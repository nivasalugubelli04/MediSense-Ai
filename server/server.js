const path = require('path');
const fs = require('fs');
const http = require('http');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const jwt = require('jsonwebtoken');
const { Server } = require('socket.io');

const { getEnvConfig, getConfigurationStatus } = require('./config/envConfig');
const { connectDB, getDbStatus } = require('./config/db');
const { ensureSeeded } = require('./seed');
const { syncRagToDatabase, ensureRagIndexInitialized } = require('./rag/documentIngestor');
const { apiLimiter } = require('./middleware/rateLimiters');
const { getJwtSecret } = require('./middleware/auth');
const User = require('./models/User');
const { processUserChatTurn } = require('./controllers/chatController');
const { getKnowledgeSystemStats } = require('./agents/orchestrator');

const authRoutes = require('./routes/authRoutes');
const profileRoutes = require('./routes/profileRoutes');
const sosRoutes = require('./routes/sosRoutes');
const chatRoutes = require('./routes/chatRoutes');
const bloodRoutes = require('./routes/bloodRoutes');

const app = express();
app.set('trust proxy', 1);
const server = http.createServer(app);

const cfg = getEnvConfig();
const allowedOrigins = cfg.clientUrl
  .split(',')
  .map(s => s.trim())
  .filter(Boolean);

const corsOptions = {
  origin(origin, callback) {
    if (!origin) return callback(null, true);
    if (
      allowedOrigins.includes('*') ||
      allowedOrigins.includes(origin) ||
      /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin) ||
      /^https:\/\/medi-sense-ai[a-z0-9-]*\.netlify\.app$/.test(origin)
    ) {
      return callback(null, true);
    }
    return callback(new Error('Origin not allowed by CORS'));
  },
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  credentials: true
};

const io = new Server(server, { cors: corsOptions });
app.set('io', io);

// Security & Parsing Middleware
app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors(corsOptions));
app.use(express.json({ limit: '8mb' }));
app.use('/api', apiLimiter);

// Health Check
app.get('/api/health', (req, res) => {
  const ks = getKnowledgeSystemStats();
  const db = getDbStatus();
  const envStatus = getConfigurationStatus();
  res.json({
    status: 'ok',
    db,
    dbMode: db.mode,
    llm: ks.llm,
    claudeConfigured: !!cfg.anthropicApiKey,
    openaiConfigured: ks.llm.provider === 'openai' && ks.llm.configured,
    ragChunks: ks.rag.totalChunks,
    externalApis: ks.externalApis,
    configWarnings: envStatus.warnings,
    twilioConfigured: !!(process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN)
  });
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/profile', profileRoutes);
app.use('/api', sosRoutes);
app.use('/api', chatRoutes);
app.use('/api/blood', bloodRoutes);

// Socket.io Real-Time Blood Network & Streaming AI Chatbot Events
io.on('connection', socket => {
  socket.on('register:user', ({ userId, bloodGroup }) => {
    if (userId) socket.join(`user:${userId}`);
    if (bloodGroup) socket.join(`blood:${bloodGroup}`);
  });

  socket.on('chat:send', async payload => {
    const { requestId, token, text, imageBase64, mimeType, imageMetrics, language, conversationId, clientMessageId } = payload || {};
    if (!requestId) return;
    if ((!text || !String(text).trim()) && !imageBase64) {
      socket.emit('chat:error', { requestId, error: 'Please provide symptom text or an image.' });
      return;
    }

    try {
      const authToken = token || socket.handshake?.auth?.token;
      if (!authToken) {
        socket.emit('chat:error', { requestId, error: 'Authentication required.' });
        return;
      }
      const decoded = jwt.verify(authToken, getJwtSecret());
      const user = await User.findById(decoded.id);
      if (!user) {
        socket.emit('chat:error', { requestId, error: 'User session no longer valid.' });
        return;
      }

      const result = await processUserChatTurn({
        user,
        text,
        imageBase64: imageBase64 || null,
        mimeType: mimeType || 'image/jpeg',
        imageMetrics: imageMetrics || null,
        language: language || 'en-IN',
        conversationId: conversationId || null,
        clientMessageId: clientMessageId || null,
        onStep: stepInfo => socket.emit('chat:agent_step', { requestId, ...stepInfo }),
        onChunk: (delta, fullText) => socket.emit('chat:chunk', { requestId, delta, fullText })
      });

      socket.emit('chat:complete', { requestId, ...result });
    } catch (err) {
      socket.emit('chat:error', { requestId, error: err.message || 'Real-time chat failed.' });
    }
  });
});

// Serve built React client in production if present
const clientDist = path.join(__dirname, '..', 'client', 'dist');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/socket.io')) return next();
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}

// Global error handler
app.use((err, req, res, next) => {
  console.error('[Server Error]', err);
  res.status(err.status || 500).json({ error: err.message || 'Internal server error' });
});

async function start() {
  const configStatus = getConfigurationStatus();
  if (configStatus.warnings.length > 0) {
    console.warn('[Config Warnings]', configStatus.warnings.join(' | '));
  }

  await connectDB();
  await ensureSeeded();
  ensureRagIndexInitialized();
  await syncRagToDatabase().catch(err => console.warn('[RAG DB Sync]', err.message));

  const PORT = cfg.port || 5000;
  server.listen(PORT, () => {
    console.log(`Medi-Sense AI Backend running at http://127.0.0.1:${PORT}`);
  });
}

if (require.main === module) {
  start().catch(err => {
    console.error('Failed to start server:', err);
    process.exit(1);
  });
}

module.exports = { app, server, io, start };
