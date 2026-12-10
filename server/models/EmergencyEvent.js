const mongoose = require('mongoose');
const { createHybridModel } = require('./modelFactory');

const emergencyEventSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  conversation: { type: mongoose.Schema.Types.ObjectId, ref: 'Conversation', default: null },
  triggerSource: { type: String, enum: ['chat-detection', 'sos-button'], required: true },
  ruleId: { type: String, default: 'sos-manual' },
  title: { type: String, required: true },
  hospitalName: { type: String, default: '' },
  hospitalPhone: { type: String, default: '' },
  coords: {
    lat: { type: Number, default: 13.0827 },
    lng: { type: Number, default: 80.2707 }
  },
  emergencyNumbers: { type: [String], default: ['112', '108'] },
  guardianNotified: { type: Boolean, default: false },
  guardianDeliveryMode: { type: String, default: 'none' },
  status: { type: String, enum: ['warning-issued', 'sos-dispatched'], default: 'warning-issued' }
}, { collection: 'emergency_events', timestamps: true });

emergencyEventSchema.index({ user: 1, createdAt: -1 });

module.exports = createHybridModel('EmergencyEvent', emergencyEventSchema, 'emergency_events', () => ({
  conversation: null,
  ruleId: 'sos-manual',
  hospitalName: '',
  hospitalPhone: '',
  coords: { lat: 13.0827, lng: 80.2707 },
  emergencyNumbers: ['112', '108'],
  guardianNotified: false,
  guardianDeliveryMode: 'none',
  status: 'warning-issued'
}), { user: 'users' });
