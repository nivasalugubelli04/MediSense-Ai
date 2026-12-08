const mongoose = require('mongoose');
const { createHybridModel } = require('./modelFactory');

const bloodResponseSchema = new mongoose.Schema({
  donor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  name: { type: String, required: true },
  bloodGroup: { type: String, required: true },
  dist: { type: Number, default: 1.5 },
  status: { type: String, enum: ['pending', 'coming', 'stopped'], default: 'pending' },
  updatedAt: { type: Date, default: Date.now }
}, { _id: false });

const bloodRequestSchema = new mongoose.Schema({
  requester: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  requesterName: { type: String, required: true },
  bloodGroup: { type: String, required: true },
  hospital: { type: String, default: 'Apollo Hospitals, Greams Road' },
  location: {
    lat: { type: Number, default: 13.0827 },
    lng: { type: Number, default: 80.2707 }
  },
  status: { type: String, enum: ['active', 'fulfilled', 'cancelled'], default: 'active' },
  responses: { type: [bloodResponseSchema], default: [] }
}, { timestamps: true });

module.exports = createHybridModel('BloodRequest', bloodRequestSchema, 'bloodrequests', () => ({
  hospital: 'Apollo Hospitals, Greams Road',
  location: { lat: 13.0827, lng: 80.2707 },
  status: 'active',
  responses: []
}), {
  requester: 'users',
  'responses.donor': 'users'
});
