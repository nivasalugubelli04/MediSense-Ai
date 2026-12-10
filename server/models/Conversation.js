const mongoose = require('mongoose');
const { createHybridModel } = require('./modelFactory');

const conversationSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  title: { type: String, default: 'Health Consultation', trim: true, maxlength: 140 },
  lastAgent: { type: String, default: 'Medical Knowledge Agent' },
  messageCount: { type: Number, default: 0, min: 0 },
  emergencyFlagged: { type: Boolean, default: false },
  lastMessageAt: { type: Date, default: Date.now },
  active: { type: Boolean, default: true }
}, { collection: 'conversations', timestamps: true });

conversationSchema.index({ user: 1, lastMessageAt: -1 });

module.exports = createHybridModel('Conversation', conversationSchema, 'conversations', () => ({
  title: 'Health Consultation',
  lastAgent: 'Medical Knowledge Agent',
  messageCount: 0,
  emergencyFlagged: false,
  lastMessageAt: new Date().toISOString(),
  active: true
}), { user: 'users' });
