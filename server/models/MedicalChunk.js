const mongoose = require('mongoose');
const { createHybridModel } = require('./modelFactory');

const medicalChunkSchema = new mongoose.Schema({
  chunkId: { type: String, required: true, unique: true, trim: true },
  document: { type: mongoose.Schema.Types.ObjectId, ref: 'MedicalDocument', default: null, index: true },
  docId: { type: String, required: true, index: true },
  hash: { type: String, required: true, index: true },
  title: { type: String, required: true },
  category: { type: String, required: true, index: true },
  specialty: { type: String, default: 'General Medicine' },
  source: { type: String, required: true },
  url: { type: String, default: '' },
  publishedDate: { type: String, default: '' },
  content: { type: String, required: true },
  keywords: { type: [String], default: [] },
  anatomicalRegions: { type: [String], default: [] },
  topics: { type: [String], default: [] },
  embedding: { type: [Number], default: undefined }
}, { collection: 'medical_chunks', timestamps: true });

medicalChunkSchema.index({ title: 'text', content: 'text' });

module.exports = createHybridModel('MedicalChunk', medicalChunkSchema, 'medical_chunks', () => ({
  document: null,
  specialty: 'General Medicine',
  url: '',
  keywords: []
}));
