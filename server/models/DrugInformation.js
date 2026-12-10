const mongoose = require('mongoose');
const { createHybridModel } = require('./modelFactory');

const drugInformationSchema = new mongoose.Schema({
  genericName: { type: String, required: true, unique: true, lowercase: true, trim: true },
  rxcui: { type: String, default: null, index: true },
  brandNames: { type: [String], default: [] },
  route: { type: [String], default: [] },
  indications: { type: String, default: '' },
  warnings: { type: String, default: '' },
  sideEffects: { type: String, default: '' },
  contraindications: { type: String, default: '' },
  interactions: { type: String, default: '' },
  precautions: { type: String, default: '' },
  source: { type: String, required: true },
  url: { type: String, default: '' },
  publishedDate: { type: String, default: '' },
  fetchedAt: { type: Date, default: Date.now }
}, { collection: 'drug_information', timestamps: true });

module.exports = createHybridModel('DrugInformation', drugInformationSchema, 'drug_information', () => ({
  rxcui: null,
  brandNames: [],
  route: [],
  indications: '',
  warnings: '',
  sideEffects: '',
  contraindications: '',
  interactions: '',
  precautions: '',
  url: '',
  fetchedAt: new Date().toISOString()
}));
