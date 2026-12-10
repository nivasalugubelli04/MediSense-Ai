const fs = require('fs');
const path = require('path');
const { VERIFIED_MEDICAL_DOCUMENTS } = require('./knowledgeSources');
const { vectorStore, hashContent } = require('./vectorStore');
const MedicalDocument = require('../models/MedicalDocument');
const MedicalChunk = require('../models/MedicalChunk');

const CUSTOM_INGEST_DIR = path.join(__dirname, '..', 'data', 'knowledge');

function cleanClinicalText(raw = '') {
  return String(raw || '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

function chunkText(text, maxChars = 480, overlapChars = 80) {
  const clean = cleanClinicalText(text);
  if (!clean) return [];
  if (clean.length <= maxChars) return [clean];

  const sentences = clean.split(/(?<=[.!?])\s+/);
  const chunks = [];
  let current = '';

  for (const s of sentences) {
    if ((current + ' ' + s).trim().length <= maxChars) {
      current = (current + ' ' + s).trim();
    } else {
      if (current) chunks.push(current);
      if (s.length > maxChars) {
        for (let i = 0; i < s.length; i += maxChars - overlapChars) {
          chunks.push(s.slice(i, i + maxChars).trim());
        }
        current = '';
      } else {
        let tail = current ? current.slice(-overlapChars) : '';
        const firstSpace = tail.indexOf(' ');
        if (firstSpace > -1) tail = tail.slice(firstSpace + 1);
        current = `${tail} ${s}`.trim();
      }
    }
  }
  if (current) chunks.push(current);
  return chunks.filter(Boolean);
}

function parseCsvLine(line) {
  const out = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"' && line[i + 1] === '"') { cur += '"'; i++; continue; }
    if (ch === '"') { inQuotes = !inQuotes; continue; }
    if (ch === ',' && !inQuotes) { out.push(cur.trim()); cur = ''; continue; }
    cur += ch;
  }
  out.push(cur.trim());
  return out;
}

function parseCsvRecords(rawCsv, fileName) {
  const lines = rawCsv.split(/\r?\n/).filter(l => l.trim());
  if (lines.length < 2) return [];
  const headers = parseCsvLine(lines[0]).map(h => h.toLowerCase());
  const records = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = parseCsvLine(lines[i]);
    const row = {};
    headers.forEach((h, idx) => { row[h] = cols[idx] || ''; });
    const content = row.content || row.answer || row.description || row.text || '';
    const title = row.title || row.question || row.disease || row.topic || `${fileName} #${i}`;
    if (!content.trim()) continue;
    records.push({
      id: `${fileName}-row-${i}`,
      title,
      category: row.category || 'medical_reference',
      specialty: row.specialty || 'General Medicine',
      source: row.source || 'Verified Uploaded CSV Dataset',
      url: row.url || '',
      publishedDate: row.publisheddate || row.date || '2025-01-01',
      license: row.license || 'Verified Open Access',
      keywords: (row.keywords || '').split(/[;|]/).map(s => s.trim()).filter(Boolean),
      content
    });
  }
  return records;
}

function validateAndDeduplicateRecords(records = []) {
  const seenHashes = new Set();
  const seenTitles = new Map();
  const cleaned = [];
  let skippedCorrupt = 0;
  let duplicatesRemoved = 0;
  let outdatedFlagged = 0;

  for (const rec of records) {
    const text = cleanClinicalText(rec.content);
    const title = cleanClinicalText(rec.title);
    if (!title || text.length < 30 || !rec.source) {
      skippedCorrupt++;
      continue;
    }

    const h = hashContent(`${title}::${text}`);
    if (seenHashes.has(h)) {
      duplicatesRemoved++;
      continue;
    }
    seenHashes.add(h);

    const year = Number(String(rec.publishedDate || '2025').slice(0, 4)) || 2025;
    const isOutdated = year < 2019;
    if (isOutdated) outdatedFlagged++;

    if (seenTitles.has(title.toLowerCase())) {
      const prevYear = seenTitles.get(title.toLowerCase());
      if (year < prevYear) {
        duplicatesRemoved++;
        continue;
      }
    }
    seenTitles.set(title.toLowerCase(), year);

    cleaned.push({
      ...rec,
      title,
      content: text,
      outdatedWarning: isOutdated
    });
  }

  return { cleaned, skippedCorrupt, duplicatesRemoved, outdatedFlagged };
}

function loadCustomFiles(dir = CUSTOM_INGEST_DIR) {
  if (!fs.existsSync(dir)) return [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const loaded = [];
  for (const entry of entries) {
    if (!entry.isFile()) continue;
    const fullPath = path.join(dir, entry.name);
    const ext = path.extname(entry.name).toLowerCase();
    try {
      const raw = fs.readFileSync(fullPath, 'utf8');
      if (ext === '.json') {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) loaded.push(...parsed);
      } else if (ext === '.csv') {
        loaded.push(...parseCsvRecords(raw, entry.name));
      } else if (ext === '.md' || ext === '.txt') {
        loaded.push({
          id: `doc-${entry.name}`,
          title: entry.name.replace(ext, '').replace(/[-_]/g, ' '),
          category: 'medical_reference',
          specialty: 'General Medicine',
          source: `Local Document (${entry.name})`,
          url: '',
          publishedDate: '2025-01-01',
          license: 'Project Knowledge File',
          keywords: [],
          content: raw
        });
      }
    } catch (err) {
      console.warn(`[DocumentIngestor] Failed to parse ${entry.name}:`, err.message);
    }
  }
  return loaded;
}

function runIngestionPipeline(extraRecords = []) {
  const customRecords = loadCustomFiles();
  const combined = [...VERIFIED_MEDICAL_DOCUMENTS, ...customRecords, ...extraRecords];
  const { cleaned, skippedCorrupt, duplicatesRemoved, outdatedFlagged } = validateAndDeduplicateRecords(combined);

  const chunks = [];
  for (const doc of cleaned) {
    const parts = chunkText(doc.content, 480, 75);
    parts.forEach((part, idx) => {
      chunks.push({
        id: `${doc.id}#${idx + 1}`,
        hash: hashContent(`${doc.title}::${part}`),
        title: doc.title,
        category: doc.category,
        specialty: doc.specialty,
        source: doc.source,
        url: doc.url,
        publishedDate: doc.publishedDate,
        license: doc.license,
        keywords: doc.keywords || [],
        anatomicalRegions: doc.anatomicalRegions || [],
        topics: doc.topics || [],
        outdatedWarning: Boolean(doc.outdatedWarning),
        content: part
      });
    });
  }

  const replaceAll = extraRecords.length === 0;
  const indexResult = vectorStore.upsertChunks(chunks, true, replaceAll);
  return {
    documentsProcessed: combined.length,
    validDocuments: cleaned.length,
    skippedCorrupt,
    duplicatesRemoved,
    outdatedFlagged,
    chunksIndexed: chunks.length,
    ...indexResult
  };
}

function ensureRagIndexInitialized() {
  if (vectorStore.chunks.length === 0) {
    return runIngestionPipeline();
  }
  return { totalChunks: vectorStore.chunks.length, alreadyLoaded: true };
}

async function syncRagToDatabase(extraRecords = []) {
  const customRecords = loadCustomFiles();
  const combined = [...VERIFIED_MEDICAL_DOCUMENTS, ...customRecords, ...extraRecords];
  const { cleaned } = validateAndDeduplicateRecords(combined);

  let docsSynced = 0;
  let chunksSynced = 0;
  for (const doc of cleaned) {
    const parts = chunkText(doc.content, 480, 75);
    const contentHash = hashContent(`${doc.title}::${doc.content}`);
    const savedDoc = await MedicalDocument.findOneAndUpdate(
      { docId: doc.id },
      {
        docId: doc.id,
        title: doc.title,
        category: doc.category,
        specialty: doc.specialty || 'General Medicine',
        source: doc.source,
        url: doc.url || '',
        publishedDate: doc.publishedDate || '',
        license: doc.license || 'Public Health Open Reference',
        contentHash,
        chunkCount: parts.length,
        outdatedWarning: Boolean(doc.outdatedWarning)
      },
      { upsert: true, new: true }
    );
    docsSynced++;

    for (let idx = 0; idx < parts.length; idx++) {
      const part = parts[idx];
      const chunkId = `${doc.id}#${idx + 1}`;
      await MedicalChunk.findOneAndUpdate(
        { chunkId },
        {
          chunkId,
          document: savedDoc._id,
          docId: doc.id,
          hash: hashContent(`${doc.title}::${part}`),
          title: doc.title,
          category: doc.category,
          specialty: doc.specialty || 'General Medicine',
          source: doc.source,
          url: doc.url || '',
          publishedDate: doc.publishedDate || '',
          content: part,
          keywords: doc.keywords || []
        },
        { upsert: true, new: true }
      );
      chunksSynced++;
    }
  }
  return { docsSynced, chunksSynced };
}

module.exports = {
  cleanClinicalText,
  chunkText,
  parseCsvRecords,
  validateAndDeduplicateRecords,
  runIngestionPipeline,
  ensureRagIndexInitialized,
  syncRagToDatabase
};
