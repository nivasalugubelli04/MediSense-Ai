const mongoose = require('mongoose');

let useLocalAdapter = false;

async function connectDB() {
  const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/medisense';
  try {
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 2000,
      connectTimeoutMS: 2000
    });
    useLocalAdapter = false;
    console.log(`[DB] Connected to MongoDB: ${uri}`);
  } catch (err) {
    useLocalAdapter = true;
    console.warn(`[DB] MongoDB unavailable (${err.message}). Using persistent local store adapter (server/data/local-db.json).`);
  }
}

function isUsingLocalAdapter() {
  return useLocalAdapter;
}

module.exports = { connectDB, isUsingLocalAdapter, isLocalAdapter: isUsingLocalAdapter };
