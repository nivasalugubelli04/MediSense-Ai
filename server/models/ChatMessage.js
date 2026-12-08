const mongoose = require('mongoose');
const { createHybridModel } = require('./modelFactory');

const chatMessageSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  role: { type: String, enum: ['user', 'assistant'], required: true },
  content: { type: String, required: true },
  imageDataUrl: { type: String, default: null },
  language: { type: String, default: 'en-IN' },
  mlPrediction: { type: Object, default: null },
  createdAt: { type: Date, default: Date.now }
});

module.exports = createHybridModel('ChatMessage', chatMessageSchema, 'chatmessages', () => ({
  imageDataUrl: null,
  language: 'en-IN',
  mlPrediction: null
}), { user: 'users' });
