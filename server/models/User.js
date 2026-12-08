const mongoose = require('mongoose');
const { createHybridModel } = require('./modelFactory');

const userSchema = new mongoose.Schema({
  phone: { type: String, required: true, unique: true, trim: true },
  name: { type: String, required: true, trim: true },
  age: { type: Number, required: true, min: 1, max: 120 },
  gender: { type: String, enum: ['', 'Male', 'Female', 'Other'], default: '' },
  bloodGroup: { type: String, required: true, enum: ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'] },
  passwordHash: { type: String, required: true },
  guardian: {
    name: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true }
  },
  location: {
    lat: { type: Number, default: 13.0827 },
    lng: { type: Number, default: 80.2707 }
  },
  donorOptIn: { type: Boolean, default: true },
  sessionCount: { type: Number, default: 1 },
  lastLogin: { type: Date, default: Date.now }
}, { timestamps: true });

module.exports = createHybridModel('User', userSchema, 'users', () => ({
  gender: '',
  location: { lat: 13.0827, lng: 80.2707 },
  donorOptIn: true,
  sessionCount: 1,
  lastLogin: new Date().toISOString()
}));
