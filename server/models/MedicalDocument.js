const mongoose = require('mongoose');
const { createHybridModel } = require('./modelFactory');

const medicalDocumentSchema = new mongoose.Schema({
  docId: { type: String, required: true, unique: true, trim: true },
  title: { type: String, required: true, trim: true },
  category: { type: String, required: true, index: true },
  specialty: { type: String, default: 'General Medicine' },
  source: { type: String, required: true },
  url: { type: String, default: '' },
  publishedDate: { type: String, default: '' },
  license: { type: String, default: 'Public Health Open Reference' },
  contentHash: { type: String, required: true, unique: true },
  chunkCount: { type: Number, default: 1, min: 1 },
  outdatedWarning: { type: Boolean, default: false }
}, { collection: 'medical_documents', timestamps: true });

module.exports = createHybridModel('MedicalDocument', medicalDocumentSchema, 'medical_documents', () => ({
  specialty: 'General Medicine',
  url: '',
  license: 'Public Health Open Reference',
  chunkCount: 1,
  outdatedWarning: false
}));
