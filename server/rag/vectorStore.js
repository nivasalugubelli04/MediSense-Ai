const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const INDEX_FILE = path.join(__dirname, '..', 'data', 'rag-index.json');

// Synonym & spelling normalization map to improve semantic recall across patient phrasing & Indian languages
const SEMANTIC_EXPANSIONS = {
  simtomeus: 'symptoms',
  symtoms: 'symptoms',
  simptoms: 'symptoms',
  breathless: 'shortness of breath breathing difficulty dyspnea',
  breathlessness: 'shortness of breath breathing difficulty dyspnea',
  chest: 'chest cardiac heart angina coronary',
  dizziness: 'dizzy vertigo lightheaded balance faint',
  giddiness: 'dizzy vertigo lightheaded',
  loose: 'diarrhea watery stool gastroenteritis',
  acidity: 'acid reflux heartburn gastritis gerd stomach',
  sugar: 'blood glucose diabetes hypoglycemia hyperglycemia',
  bp: 'blood pressure hypertension',
  burning: 'burning urination dysuria uti',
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
    if (out.includes(token)) {
      out += ' ' + expansion;
    }
  }
  return out;
}

const STOPWORDS = new Set([
  'what', 'which', 'who', 'whom', 'when', 'where', 'why', 'how', 'are', 'is', 'was', 'were',
  'the', 'and', 'or', 'for', 'of', 'to', 'in', 'on', 'at', 'by', 'with', 'from', 'about',
  'can', 'could', 'would', 'should', 'do', 'does', 'did', 'has', 'have', 'had', 'be', 'been',
  'me', 'my', 'your', 'you', 'i', 'we', 'they', 'it', 'its', 'this', 'that', 'these', 'those',
  'common', 'tell', 'explain', 'give', 'some', 'any', 'used', 'use', 'possible', 'causes', 'symptoms'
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

  search(query, { topK = 5, category = null, minScore = 0.04 } = {}) {
    if (!this.chunks.length || !String(query || '').trim()) return [];
    const qTokens = tokenizeForVector(query);
    if (!qTokens.length) return [];

    const qTf = {};
    for (const t of qTokens) qTf[t] = (qTf[t] || 0) + 1;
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
      if (cosine >= minScore) {
        scored.push({
          id: chunk.id,
          title: chunk.title,
          category: chunk.category,
          specialty: chunk.specialty,
          source: chunk.source,
          url: chunk.url,
          publishedDate: chunk.publishedDate,
          license: chunk.license,
          content: chunk.content,
          score: Number(cosine.toFixed(4))
        });
      }
    }

    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, topK);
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
  normalizeAndExpand
};
