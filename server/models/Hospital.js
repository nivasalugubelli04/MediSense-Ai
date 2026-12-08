const mongoose = require('mongoose');
const { createHybridModel } = require('./modelFactory');

const hospitalSchema = new mongoose.Schema({
  name: { type: String, required: true, unique: true },
  area: { type: String, required: true },
  phone: { type: String, required: true },
  lat: { type: Number, required: true },
  lng: { type: Number, required: true }
}, { timestamps: true });

module.exports = createHybridModel('Hospital', hospitalSchema, 'hospitals');
