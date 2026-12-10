const {
  CLINICAL_TRAINING_SAMPLES,
  RISK_TRAINING_VECTORS,
  MULTILINGUAL_SYMPTOM_LEXICON
} = require('../data/trainingData');
const { SYMPTOM_SYNONYMS } = require('../data/medicalDatasets');

const HIGH_CONDITIONS = new Set(['heart', 'diabetes', 'bp', 'kidney', 'stroke', 'copd', 'cancer']);
const MED_CONDITIONS = new Set(['asthma', 'thyroid', 'epilepsy']);

function normalizeMultilingualText(text = '') {
  let out = String(text || '').toLowerCase();
  for (const [nativeToken, enToken] of Object.entries(MULTILINGUAL_SYMPTOM_LEXICON)) {
    if (out.includes(nativeToken)) {
      out += ' ' + enToken;
    }
  }
  for (const [synonym, canonical] of Object.entries(SYMPTOM_SYNONYMS)) {
    if (out.includes(synonym)) {
      out += ' ' + canonical;
    }
  }
  return out;
}

function tokenize(text) {
  const cleaned = normalizeMultilingualText(text)
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .trim();
  if (!cleaned) return [];
  const words = cleaned.split(/\s+/).filter(Boolean);
  const bigrams = [];
  for (let i = 0; i < words.length - 1; i++) {
    bigrams.push(`${words[i]}_${words[i + 1]}`);
  }
  return [...words, ...bigrams];
}

class ClinicalTriageMLModel {
  constructor() {
    this.classCounts = {};
    this.tokenCountsByClass = {};
    this.totalTokensByClass = {};
    this.vocab = new Set();
    this.idf = {};
    this.totalDocs = 0;

    // Logistic regression weights (6 features + bias)
    this.weights = [0, 0, 0, 0, 0, 0];
    this.bias = 0;

    this.metrics = {
      trainedAt: null,
      textSamples: 0,
      vocabSize: 0,
      classes: 0,
      textTrainAccuracy: 0,
      riskTrainAccuracy: 0
    };

    this.train();
  }

  train() {
    this._trainNaiveBayes(CLINICAL_TRAINING_SAMPLES);
    this._trainLogisticRisk(RISK_TRAINING_VECTORS);
    this.metrics.trainedAt = new Date().toISOString();
  }

  _trainNaiveBayes(samples) {
    this.classCounts = {};
    this.tokenCountsByClass = {};
    this.totalTokensByClass = {};
    this.vocab = new Set();
    this.totalDocs = samples.length;

    const df = {};
    for (const sample of samples) {
      const { text, label } = sample;
      this.classCounts[label] = (this.classCounts[label] || 0) + 1;
      if (!this.tokenCountsByClass[label]) {
        this.tokenCountsByClass[label] = {};
        this.totalTokensByClass[label] = 0;
      }

      const tokens = tokenize(text);
      const uniqueInDoc = new Set(tokens);
      for (const tok of uniqueInDoc) {
        df[tok] = (df[tok] || 0) + 1;
      }
      for (const tok of tokens) {
        this.vocab.add(tok);
        this.tokenCountsByClass[label][tok] = (this.tokenCountsByClass[label][tok] || 0) + 1;
        this.totalTokensByClass[label] += 1;
      }
    }

    for (const tok of this.vocab) {
      this.idf[tok] = Math.log((this.totalDocs + 1) / ((df[tok] || 0) + 1)) + 1;
    }

    // Evaluate training accuracy
    let correct = 0;
    for (const s of samples) {
      const pred = this.classifyText(s.text);
      if (pred.category === s.label) correct++;
    }

    this.metrics.textSamples = samples.length;
    this.metrics.vocabSize = this.vocab.size;
    this.metrics.classes = Object.keys(this.classCounts).length;
    this.metrics.textTrainAccuracy = Number(((correct / samples.length) * 100).toFixed(1));
  }

  _sigmoid(z) {
    return 1 / (1 + Math.exp(-Math.max(-30, Math.min(30, z))));
  }

  _trainLogisticRisk(vectors) {
    const lr = 0.35;
    const epochs = 450;
    this.weights = [0, 0, 0, 0, 0, 0];
    this.bias = 0;

    for (let ep = 0; ep < epochs; ep++) {
      const gradW = [0, 0, 0, 0, 0, 0];
      let gradB = 0;
      for (const { x, y } of vectors) {
        let z = this.bias;
        for (let i = 0; i < x.length; i++) z += this.weights[i] * x[i];
        const pred = this._sigmoid(z);
        const err = pred - y;
        for (let i = 0; i < x.length; i++) gradW[i] += err * x[i];
        gradB += err;
      }
      for (let i = 0; i < this.weights.length; i++) {
        this.weights[i] -= (lr * gradW[i]) / vectors.length;
      }
      this.bias -= (lr * gradB) / vectors.length;
    }

    let correct = 0;
    for (const { x, y } of vectors) {
      let z = this.bias;
      for (let i = 0; i < x.length; i++) z += this.weights[i] * x[i];
      const pred = this._sigmoid(z) >= 0.5 ? 1 : 0;
      if (pred === y) correct++;
    }
    this.metrics.riskTrainAccuracy = Number(((correct / vectors.length) * 100).toFixed(1));
  }

  classifyText(text) {
    const tokens = tokenize(text);
    const classes = Object.keys(this.classCounts);
    const V = Math.max(1, this.vocab.size);
    const logProbs = {};

    for (const cls of classes) {
      let logP = Math.log(this.classCounts[cls] / this.totalDocs);
      const denom = (this.totalTokensByClass[cls] || 0) + V;
      for (const tok of tokens) {
        const count = this.tokenCountsByClass[cls]?.[tok] || 0;
        const weight = this.idf[tok] || 1;
        logP += weight * Math.log((count + 1) / denom);
      }
      logProbs[cls] = logP;
    }

    const maxLog = Math.max(...Object.values(logProbs));
    let sumExp = 0;
    const probs = {};
    for (const cls of classes) {
      probs[cls] = Math.exp(logProbs[cls] - maxLog);
      sumExp += probs[cls];
    }
    let bestClass = classes[0];
    let bestProb = 0;
    for (const cls of classes) {
      probs[cls] = probs[cls] / sumExp;
      if (probs[cls] > bestProb) {
        bestProb = probs[cls];
        bestClass = cls;
      }
    }

    return {
      category: bestClass,
      confidence: Number((bestProb * 100).toFixed(1)),
      normalizedText: normalizeMultilingualText(text)
    };
  }

  predict({ text, user, profile, image }) {
    const textPred = this.classifyText(text || (image ? 'skin rash wound' : 'general symptom'));
    const lower = textPred.normalizedText;

    const age = Number(user?.age || 30);
    const conditions = profile?.conditions || [];
    const emergencies = profile?.emergencies || [];

    const highCount = conditions.filter(c => HIGH_CONDITIONS.has(c)).length;
    const medCount = conditions.filter(c => MED_CONDITIONS.has(c)).length;
    const hasEmergency = emergencies.length > 0 ? 1 : 0;

    let severity = 0.35;
    if (/7-10|7–10|severe|unbearable|worst|crushing|critical|103|104|faint|blood/.test(lower)) severity = 0.92;
    else if (/4-6|4–6|moderate|days|vomiting|high fever/.test(lower)) severity = 0.62;
    else if (/1-3|1–3|mild|low grade/.test(lower)) severity = 0.22;

    if (image?.metrics?.rednessRatio > 0.24) severity = Math.max(severity, 0.65);

    const isCriticalCategory = ['cardiac_emergency', 'stroke_emergency', 'hypoglycemia'].includes(textPred.category) ? 1 : 0;

    const x = [
      Math.min(1, age / 100),
      Math.min(1, highCount / 4),
      Math.min(1, medCount / 3),
      hasEmergency,
      severity,
      isCriticalCategory
    ];

    let z = this.bias;
    for (let i = 0; i < x.length; i++) z += this.weights[i] * x[i];
    const probability = this._sigmoid(z);
    const pct = Math.round(probability * 100);

    let predictedRisk = 'LOW';
    let predictedUrgency = 'LOW';
    if (probability >= 0.72 || isCriticalCategory) {
      predictedRisk = 'HIGH';
      predictedUrgency = probability >= 0.84 || isCriticalCategory ? 'CRITICAL' : 'HIGH';
    } else if (probability >= 0.44) {
      predictedRisk = 'MEDIUM';
      predictedUrgency = 'MEDIUM';
    }

    const factors = [];
    if (hasEmergency) factors.push('Prior emergency history');
    if (highCount > 0) factors.push(`${highCount} high-risk chronic condition(s)`);
    if (age > 65) factors.push(`Age ${age} (>65 risk factor)`);
    if (isCriticalCategory) factors.push(`ML category: ${textPred.category.replace('_', ' ')}`);
    if (severity >= 0.75) factors.push('High reported symptom severity');

    return {
      category: textPred.category,
      categoryConfidence: textPred.confidence,
      riskProbability: pct,
      predictedRisk,
      predictedUrgency,
      contributingFactors: factors,
      modelMetrics: this.metrics
    };
  }
}

const mlModel = new ClinicalTriageMLModel();
console.log(
  `[ML] Trained Clinical Triage Model (${mlModel.metrics.textSamples} samples, ${mlModel.metrics.vocabSize} tokens, text acc: ${mlModel.metrics.textTrainAccuracy}%, risk acc: ${mlModel.metrics.riskTrainAccuracy}%)`
);

module.exports = { mlModel, normalizeMultilingualText };
