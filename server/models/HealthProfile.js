const mongoose = require('mongoose');
const { createHybridModel } = require('./modelFactory');

const healthProfileSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true, index: true },
  conditions: { type: [String], default: [] },
  emergencies: { type: [String], default: [] },
  medications: { type: [String], default: [] },
  allergies: { type: String, default: '', maxlength: 300 },
  riskLevel: { type: String, enum: ['LOW', 'MEDIUM', 'HIGH'], default: 'LOW' },
  updatedAt: { type: Date, default: Date.now }
}, { collection: 'patient_profiles', timestamps: true });

module.exports = createHybridModel('HealthProfile', healthProfileSchema, 'patient_profiles', () => ({
  conditions: [],
  emergencies: [],
  medications: [],
  allergies: '',
  riskLevel: 'LOW',
  updatedAt: new Date().toISOString()
}), { user: 'users' });
