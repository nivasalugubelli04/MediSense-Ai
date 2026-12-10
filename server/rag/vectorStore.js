const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { getEnvConfig } = require('../config/envConfig');

const INDEX_FILE = path.join(__dirname, '..', 'data', 'rag-index.json');

// Synonym & spelling normalization map to improve semantic recall across patient phrasing & Indian languages
const SEMANTIC_EXPANSIONS = {
  simtomeus: 'symptoms',
  symtoms: 'symptoms',
  simptoms: 'symptoms',
  paracetamol: 'acetaminophen fever analgesic medication',
  paracetmol: 'paracetamol acetaminophen fever analgesic medication',
  acetaminophen: 'paracetamol fever analgesic medication',
  salbutamol: 'albuterol asthma inhaler bronchodilator',
  albuterol: 'salbutamol asthma inhaler bronchodilator',
  headche: 'headache migraine',
  diabetis: 'diabetes glucose insulin',
  stomac: 'stomach abdominal belly',
  fevr: 'fever temperature',
  diarhea: 'diarrhea loose motion gastroenteritis',
  vomitting: 'vomiting nausea',
  brething: 'breathing shortness of breath dyspnea',
  dizzines: 'dizziness vertigo lightheaded',
  paining: 'pain ache hurting tenderness',
  loosies: 'diarrhea watery stool gastroenteritis',
  gastric: 'acidity gastritis gerd stomach reflux',
  'body heat': 'fever temperature dehydration',
  hurting: 'pain hurt ache tenderness',
  hurt: 'pain ache tenderness',
  hurts: 'pain ache tenderness',
  palm: 'palm palmar center of hand tendon',
  'center of hand': 'palm palmar central palm hand pain tendon',
  'center of my hand': 'palm palmar central palm hand pain tendon',
  'middle of my hand': 'palm palmar central palm hand pain tendon',
  'center of the hand': 'palm palmar central palm hand pain tendon',
  stomach: 'stomach abdominal abdomen belly gastric',
  tummy: 'stomach abdominal abdomen belly',
  belly: 'stomach abdominal abdomen',
  breathless: 'shortness of breath breathing difficulty dyspnea',
  breathlessness: 'shortness of breath breathing difficulty dyspnea',
  chest: 'chest cardiac heart angina coronary',
  dizziness: 'dizzy vertigo lightheaded balance faint',
  giddiness: 'dizzy vertigo lightheaded',
  loose: 'diarrhea watery stool gastroenteritis',
  acidity: 'acid reflux heartburn gastritis gerd stomach',
  sugar: 'blood glucose diabetes hypoglycemia hyperglycemia',
  bp: 'blood pressure hypertension',
  'burning urination': 'burning urination dysuria uti',
  rash: 'skin rash allergy hives urticaria dermatitis',
  wound: 'cut injury bleeding laceration first aid',
  stress: 'stress anxiety mental wellness sleep',
  'காய்ச்சல்': 'fever infection dengue malaria',
  'நெஞ்சு': 'chest pain heart attack',
  'மூச்சு': 'breathing difficulty asthma',
  'தலைவலி': 'headache migraine blood pressure',
  'வயிற்று': 'stomach pain abdominal gastroenteritis',
  'बुखार': 'fever infection dengue malaria',
  'सीने': 'chest pain heart attack',
  'सांस': 'breathing difficulty asthma',
  'पेट': 'stomach pain abdominal gastroenteritis',
  'चक्कर': 'dizziness vertigo low blood sugar',
  'జ్వరం': 'fever infection',
  'ఛాతీ': 'chest pain heart',
  'പനി': 'fever infection',
  'ಜ್ವರ': 'fever infection'
};

function normalizeAndExpand(text = '') {
  let out = String(text || '').toLowerCase();
  for (const [token, expansion] of Object.entries(SEMANTIC_EXPANSIONS)) {
    const escaped = token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const hasAsciiWord = /^[a-z0-9\s]+$/i.test(token);
    const matches = hasAsciiWord ? new RegExp(`\\b${escaped}\\b`, 'i').test(out) : out.includes(token);
    if (matches) {
      out += ' ' + expansion;
    }
  }
  return out;
}

const STOPWORDS = new Set([
  'what', 'which', 'who', 'whom', 'when', 'where', 'why', 'how', 'are', 'is', 'was', 'were',
  'the', 'and', 'or', 'for', 'of', 'to', 'in', 'on', 'at', 'by', 'with', 'from', 'about',
  'can', 'could', 'would', 'should', 'do', 'does', 'did', 'has', 'have', 'had', 'be', 'been',
  'me', 'my', 'your', 'you', 'i', 'we', 'they', 'it', 'its', 'it\'s', 'this', 'that', 'these', 'those',
  'common', 'tell', 'explain', 'give', 'some', 'any', 'used', 'use', 'possible', 'causes', 'symptoms',
  'am', 'im', 'i\'m', 'getting', 'having', 'going'
]);

// High-frequency complaint words that alone must NOT trigger unrelated organ documents
const GENERIC_COMPLAINT_WORDS = new Set([
  'pain', 'ache', 'aching', 'hurt', 'hurts', 'hurting', 'sore', 'soreness', 'discomfort',
  'tender', 'tenderness', 'feel', 'feels', 'feeling', 'problem', 'issue', 'symptom', 'symptoms',
  'center', 'centre', 'middle', 'side', 'left', 'right', 'area', 'part', 'spot',
  'started', 'since', 'yesterday', 'today', 'day', 'days', 'week', 'weeks',
  'pressing', 'press', 'touch', 'mild', 'moderate', 'severe', 'slightly', 'slight', 'very',
  'really', 'lot', 'bit', 'please', 'help', 'medical', 'condition', 'conditions', 'risk'
]);

function tokenizeForVector(text = '') {
  const expanded = normalizeAndExpand(text);
  const cleaned = expanded.replace(/[^\p{L}\p{N}\s-]/gu, ' ').trim();
  if (!cleaned) return [];
  const words = cleaned.split(/\s+/).filter(w => w.length > 1 && !STOPWORDS.has(w));
  const tokens = [...words];
  for (let i = 0; i < words.length - 1; i++) {
    tokens.push(`${words[i]}_${words[i + 1]}`);
  }
  return tokens;
}

function getSignificantTokens(text = '') {
  const tokens = tokenizeForVector(text);
  return tokens.filter(t => t.includes('_') || !GENERIC_COMPLAINT_WORDS.has(t));
}

function inferFocusDomains(text = '') {
  const lower = String(text || '').toLowerCase();
  const domains = new Set();
  if (/\b(hand|palm|palmar|wrist|finger|fingers|thumb|knuckle|carpal|tendon|tendonitis|sprain|strain|ankle|knee|shoulder|elbow|limb|joint)\b/.test(lower)) {
    domains.add('musculoskeletal');
  }
  if (/\b(foot|feet|toe|ulcer|foot wound|diabetic foot|podiatry)\b/.test(lower)) {
    domains.add('foot_wound');
  }
  if (/\b(stomach|abdomen|abdominal|belly|gastritis|acidity|reflux|gerd|appendicitis|diarrhea|constipation|nausea|vomiting|indigestion|gastric|loosies)\b/.test(lower)) {
    domains.add('gastrointestinal');
  }
  if (/\b(urin|urinary|uti|bladder|kidney|renal|flank pain|pelvic|dysuria|burning urination)\b/.test(lower)) {
    domains.add('urology_renal');
  }
  if (/\b(headache|headche|migraine|forehead|temples|vertigo|dizzy|dizziness|guillain|neuropathy)\b/.test(lower)) {
    domains.add('neuro_headache');
  }
  if (/\b(chest|heart|cardiac|angina|hypertension|blood pressure)\b/.test(lower)) {
    domains.add('cardiac');
  }
  if (/\b(breath|breathing|asthma|wheez|lung|pneumonia|cough)\b/.test(lower)) {
    domains.add('respiratory');
  }
  if (/\b(fever|fevr|dengue|malaria|typhoid|infection|viral|bacterial|platelet|retro-orbital)\b/.test(lower)) {
    domains.add('infectious_fever');
  }
  if (/\b(diabetes|diabetis|insulin|glucose|blood sugar|a1c|hba1c|hypoglycemia)\b/.test(lower)) {
    domains.add('endocrine_diabetes');
  }
  if (/\b(anemia|thyroid|fatigue|tiredness|pale|tsh)\b/.test(lower)) {
    domains.add('hematology_thyroid');
  }
  if (/\b(pregnancy|pregnant|preeclampsia|gestational|maternal|prenatal)\b/.test(lower)) {
    domains.add('maternal_health');
  }
  if (/\b(cbc|lab report|blood test|creatinine|sgot|sgpt|bilirubin|normal range)\b/.test(lower)) {
    domains.add('diagnostic_reports');
  }
  if (/\b(poison|poisoning|overdose|toxic)\b/.test(lower)) {
    domains.add('toxicology_emergency');
  }
  return domains;
}

function hashContent(str = '') {
  return crypto.createHash('sha256').update(String(str).trim().toLowerCase()).digest('hex').slice(0, 16);
}

class LocalMedicalVectorStore {
  constructor() {
    this.chunks = [];
    this.idf = {};
    this.docHashes = new Set();
    this.builtAt = null;
    this.loadFromDisk();
  }

  loadFromDisk() {
    try {
      if (fs.existsSync(INDEX_FILE)) {
        const raw = JSON.parse(fs.readFileSync(INDEX_FILE, 'utf8'));
        if (Array.isArray(raw.chunks) && raw.idf) {
          this.chunks = raw.chunks;
          this.idf = raw.idf;
          this.builtAt = raw.builtAt || null;
          this.docHashes = new Set(this.chunks.map(c => c.hash));
          return true;
        }
      }
    } catch (err) {
      console.warn('[RAG VectorStore] Could not read persisted index:', err.message);
    }
    return false;
  }

  saveToDisk() {
    try {
      fs.mkdirSync(path.dirname(INDEX_FILE), { recursive: true });
      fs.writeFileSync(
        INDEX_FILE,
        JSON.stringify({
          builtAt: this.builtAt,
          totalChunks: this.chunks.length,
          idf: this.idf,
          chunks: this.chunks
        }, null, 2),
        'utf8'
      );
    } catch (err) {
      console.warn('[RAG VectorStore] Disk persistence skipped:', err.message);
    }
  }

  _buildTfIdfVectors(chunkList) {
    const N = Math.max(1, chunkList.length);
    const df = {};
    const tokenized = chunkList.map(ch => {
      const text = `${ch.title || ''} ${ch.title || ''} ${(ch.keywords || []).join(' ')} ${ch.content || ''}`;
      const toks = tokenizeForVector(text);
      const unique = new Set(toks);
      for (const t of unique) df[t] = (df[t] || 0) + 1;
      return toks;
    });

    const idf = {};
    for (const [tok, count] of Object.entries(df)) {
      idf[tok] = Math.log((N + 1) / (count + 1)) + 1;
    }

    const vectorized = chunkList.map((ch, idx) => {
      const tf = {};
      for (const tok of tokenized[idx]) tf[tok] = (tf[tok] || 0) + 1;
      const vec = {};
      let normSq = 0;
      const len = Math.max(1, tokenized[idx].length);
      for (const [tok, cnt] of Object.entries(tf)) {
        const weight = (cnt / len) * (idf[tok] || 1);
        vec[tok] = weight;
        normSq += weight * weight;
      }
      return {
        ...ch,
        vec,
        norm: Math.sqrt(normSq) || 1
      };
    });

    this.idf = idf;
    this.chunks = vectorized;
    this.docHashes = new Set(vectorized.map(c => c.hash));
    this.builtAt = new Date().toISOString();
  }

  upsertChunks(newChunks, persist = true, replaceAll = false) {
    const mapByHash = replaceAll ? new Map() : new Map(this.chunks.map(c => [c.hash, c]));
    let added = 0;
    for (const ch of newChunks) {
      const h = ch.hash || hashContent(`${ch.title}::${ch.content}`);
      if (!mapByHash.has(h)) added++;
      mapByHash.set(h, { ...ch, hash: h });
    }
    this._buildTfIdfVectors(Array.from(mapByHash.values()));
    if (persist) this.saveToDisk();
    return { added, totalChunks: this.chunks.length };
  }

  search(query, { topK = 5, category = null, minScore = null, domains = null } = {}) {
    if (!this.chunks.length || !String(query || '').trim()) return [];
    const effectiveMinScore = Number.isFinite(minScore) ? minScore : getEnvConfig().ragMinScore;
    const qTokens = tokenizeForVector(query);
    if (!qTokens.length) return [];

    const sigQueryTokens = [...new Set(getSignificantTokens(query))];
    const queryDomains = domains instanceof Set ? domains : inferFocusDomains(query);

    const qTf = {};
    for (const t of qTokens) {
      const weightMult = !t.includes('_') && GENERIC_COMPLAINT_WORDS.has(t) ? 0.18 : 1;
      qTf[t] = (qTf[t] || 0) + weightMult;
    }
    const qVec = {};
    let qNormSq = 0;
    for (const [t, cnt] of Object.entries(qTf)) {
      const w = (cnt / qTokens.length) * (this.idf[t] || 1);
      qVec[t] = w;
      qNormSq += w * w;
    }
    const qNorm = Math.sqrt(qNormSq) || 1;

    const scored = [];
    for (const chunk of this.chunks) {
      if (category && chunk.category !== category) continue;

      let dot = 0;
      for (const [t, qw] of Object.entries(qVec)) {
        if (chunk.vec[t]) dot += qw * chunk.vec[t];
      }
      const cosine = dot / (qNorm * (chunk.norm || 1));

      const chunkMetaText = `${chunk.title || ''} ${(chunk.keywords || []).join(' ')} ${(chunk.anatomicalRegions || []).join(' ')} ${(chunk.topics || []).join(' ')} ${chunk.content || ''}`;
      const chunkSigSet = new Set(getSignificantTokens(chunkMetaText));

      let overlapCount = 0;
      for (const st of sigQueryTokens) {
        if (chunkSigSet.has(st)) overlapCount++;
      }
      const kwOverlap = sigQueryTokens.length > 0 ? overlapCount / Math.min(sigQueryTokens.length, 6) : 0;

      // Require at least 1 meaningful clinical/anatomical keyword match when significant query terms exist
      if (sigQueryTokens.length > 0 && overlapCount === 0) continue;

      const chunkDomains = inferFocusDomains(`${chunk.title || ''} ${(chunk.keywords || []).join(' ')} ${(chunk.anatomicalRegions || []).join(' ')}`);
      let domainBoost = 0;
      let domainFactor = 1;

      if (queryDomains.size > 0 && chunkDomains.size > 0) {
        let sharedDomain = false;
        for (const d of queryDomains) {
          if (chunkDomains.has(d)) {
            sharedDomain = true;
            break;
          }
        }
        if (sharedDomain) {
          domainBoost = 1;
        } else {
          // Enforce hard anatomical/organ boundary separation for focal complaints
          const focalAnatomyMismatch =
            (queryDomains.has('musculoskeletal') && (chunkDomains.has('gastrointestinal') || chunkDomains.has('urology_renal') || chunkDomains.has('infectious_fever'))) ||
            (queryDomains.has('gastrointestinal') && (chunkDomains.has('musculoskeletal') || chunkDomains.has('urology_renal'))) ||
            (queryDomains.has('infectious_fever') && chunkDomains.has('urology_renal') && !queryDomains.has('urology_renal'));
          domainFactor = focalAnatomyMismatch ? 0.12 : 0.65;
        }
      }

      const rawHybrid = cosine * 0.50 + Math.min(1, kwOverlap) * 0.38 + domainBoost * 0.12;
      const srcLower = String(chunk.source || '').toLowerCase();
      const authorityMult = /\b(who|world health organization|cdc|nih|medlineplus|niddk|ninds|nhs|icmr|openfda|rxnorm|mohfw)\b/.test(srcLower) ? 1.08 : 1.0;
      const freshnessMult = chunk.outdatedWarning ? 0.75 : 1.0;
      const hybridScore = rawHybrid * domainFactor * authorityMult * freshnessMult;

      if (hybridScore >= effectiveMinScore) {
        scored.push({
          id: chunk.id,
          docBaseId: String(chunk.id || '').split('#')[0],
          title: chunk.title,
          category: chunk.category,
          specialty: chunk.specialty,
          anatomicalRegions: chunk.anatomicalRegions || [],
          topics: chunk.topics || [],
          source: chunk.source,
          url: chunk.url,
          publishedDate: chunk.publishedDate,
          license: chunk.license,
          outdatedWarning: Boolean(chunk.outdatedWarning),
          content: chunk.content,
          semanticScore: Number(cosine.toFixed(4)),
          keywordOverlap: Number(kwOverlap.toFixed(4)),
          score: Number(hybridScore.toFixed(4))
        });
      }
    }

    scored.sort((a, b) => b.score - a.score);

    // Rerank & deduplicate by base document + near-identical content so top-K stays diverse and clean
    const deduped = [];
    const seenDocIds = new Set();
    const seenContentHashes = new Set();
    for (const item of scored) {
      const cHash = hashContent(item.content);
      if (seenContentHashes.has(cHash)) continue;
      if (item.docBaseId && seenDocIds.has(item.docBaseId)) continue;
      seenContentHashes.add(cHash);
      if (item.docBaseId) seenDocIds.add(item.docBaseId);
      deduped.push(item);
      if (deduped.length >= topK) break;
    }
    return deduped;
  }

  getStats() {
    const sources = new Set(this.chunks.map(c => c.source));
    const categories = new Set(this.chunks.map(c => c.category));
    return {
      totalChunks: this.chunks.length,
      vocabTerms: Object.keys(this.idf).length,
      uniqueSources: Array.from(sources),
      categories: Array.from(categories),
      builtAt: this.builtAt
    };
  }
}

const vectorStore = new LocalMedicalVectorStore();

module.exports = {
  vectorStore,
  LocalMedicalVectorStore,
  hashContent,
  tokenizeForVector,
  normalizeAndExpand,
  getSignificantTokens,
  inferFocusDomains,
  GENERIC_COMPLAINT_WORDS
};
