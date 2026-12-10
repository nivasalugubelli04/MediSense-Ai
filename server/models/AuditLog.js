const mongoose = require('mongoose');
const { createHybridModel } = require('./modelFactory');

// Stores security/clinical telemetry events WITHOUT storing raw sensitive patient health content
const auditLogSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
  action: { type: String, required: true, index: true },
  resource: { type: String, default: 'chat' },
  status: { type: String, enum: ['success', 'warning', 'error'], default: 'success' },
  engine: { type: String, default: null },
  emergencyDetected: { type: Boolean, default: false },
  latencyMs: { type: Number, default: 0 },
  detail: { type: String, default: '', maxlength: 240 }
}, { collection: 'audit_logs', timestamps: true });

auditLogSchema.index({ user: 1, createdAt: -1 });

module.exports = createHybridModel('AuditLog', auditLogSchema, 'audit_logs', () => ({
  user: null,
  resource: 'chat',
  status: 'success',
  engine: null,
  emergencyDetected: false,
  latencyMs: 0,
  detail: ''
}));
