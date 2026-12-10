const mongoose = require('mongoose');
const { createHybridModel } = require('./modelFactory');

const chatMessageSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  conversation: { type: mongoose.Schema.Types.ObjectId, ref: 'Conversation', default: null, index: true },
  clientMessageId: { type: String, default: undefined },
  role: { type: String, enum: ['user', 'assistant'], required: true },
  content: { type: String, required: true },
  agentName: { type: String, default: null },
  engine: { type: String, default: null },
  citations: { type: [Object], default: [] },
  emergencyDetected: { type: Boolean, default: false },
  imageDataUrl: { type: String, default: null },
  language: { type: String, default: 'en-IN' },
  mlPrediction: { type: Object, default: null },
  createdAt: { type: Date, default: Date.now }
}, { collection: 'messages', timestamps: true });

chatMessageSchema.index({ user: 1, conversation: 1, createdAt: 1 });
chatMessageSchema.index({ user: 1, clientMessageId: 1 }, { unique: true, sparse: true });

module.exports = createHybridModel('ChatMessage', chatMessageSchema, 'messages', () => ({
  conversation: null,
  agentName: null,
  engine: null,
  citations: [],
  emergencyDetected: false,
  imageDataUrl: null,
  language: 'en-IN',
  mlPrediction: null
}), { user: 'users' });
