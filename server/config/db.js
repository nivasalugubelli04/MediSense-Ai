const mongoose = require('mongoose');
const { getEnvConfig } = require('./envConfig');

let useLocalAdapter = false;
let lastConnectionError = null;
let listenersRegistered = false;

function maskMongoUri(uri = '') {
  return String(uri || '').replace(/\/\/([^:]+):([^@]+)@/, '//***:***@');
}

function registerConnectionListeners() {
  if (listenersRegistered) return;
  listenersRegistered = true;

  mongoose.connection.on('connected', () => {
    useLocalAdapter = false;
    lastConnectionError = null;
    console.log(`[DB] MongoDB connected (database: ${mongoose.connection.name})`);
  });

  mongoose.connection.on('reconnected', () => {
    useLocalAdapter = false;
    lastConnectionError = null;
    console.log(`[DB] MongoDB reconnected (database: ${mongoose.connection.name})`);
  });

  mongoose.connection.on('disconnected', () => {
    console.warn('[DB] MongoDB disconnected.');
  });

  mongoose.connection.on('error', (err) => {
    lastConnectionError = err.message;
    console.error(`[DB] MongoDB connection error: ${err.message}`);
  });
}

async function connectDB() {
  const cfg = getEnvConfig();
  const uri = cfg.mongodbUri || 'mongodb://127.0.0.1:27017/medisense';
  const dbName = cfg.mongodbDbName || 'medisense';

  registerConnectionListeners();

  try {
    await mongoose.connect(uri, {
      dbName,
      serverSelectionTimeoutMS: 3500,
      connectTimeoutMS: 3500
    });
    useLocalAdapter = false;
    lastConnectionError = null;
    return { connected: true, dbName: mongoose.connection.name || dbName, mode: 'mongodb' };
  } catch (err) {
    lastConnectionError = err.message;
    if (cfg.requireMongoDb) {
      throw new Error(`MongoDB connection required (REQUIRE_MONGODB=true) but failed for ${maskMongoUri(uri)}: ${err.message}`);
    }
    useLocalAdapter = true;
    console.warn(`[DB] MongoDB unavailable (${err.message}) for ${maskMongoUri(uri)}. Local fallback store active until MongoDB is reachable.`);
    return { connected: false, dbName, mode: 'local-fallback-mongodb-unavailable', error: err.message };
  }
}

function isUsingLocalAdapter() {
  return useLocalAdapter || mongoose.connection.readyState !== 1;
}

function getDbStatus() {
  const cfg = getEnvConfig();
  const readyState = mongoose.connection.readyState; // 0=disconnected, 1=connected, 2=connecting, 3=disconnecting
  const states = { 0: 'disconnected', 1: 'connected', 2: 'connecting', 3: 'disconnecting' };
  return {
    connected: readyState === 1,
    readyState: states[readyState] || 'unknown',
    mode: readyState === 1 ? 'mongodb' : 'local-fallback-mongodb-unavailable',
    dbName: mongoose.connection.name || cfg.mongodbDbName || 'medisense',
    uriConfigured: Boolean(cfg.mongodbUri),
    requireMongoDb: cfg.requireMongoDb,
    lastError: lastConnectionError
  };
}

module.exports = {
  connectDB,
  isUsingLocalAdapter,
  isLocalAdapter: isUsingLocalAdapter,
  getDbStatus,
  maskMongoUri
};
