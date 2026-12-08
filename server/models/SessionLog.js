const mongoose = require('mongoose');
const { createHybridModel } = require('./modelFactory');

const sessionLogSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  summary: { type: String, required: true, maxlength: 60 },
  risk: { type: String, enum: ['LOW', 'MEDIUM', 'HIGH'], default: 'LOW' },
  ts: { type: Date, default: Date.now }
});

module.exports = createHybridModel('SessionLog', sessionLogSchema, 'sessionlogs', () => ({
  risk: 'LOW',
  ts: new Date().toISOString()
}), { user: 'users' });
