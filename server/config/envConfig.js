const path = require('path');
const fs = require('fs');
const dotenv = require('dotenv');

const ROOT_DIR = path.join(__dirname, '..', '..');

// Load .env first, then .env.local overrides (if present) without printing secrets
const envFiles = ['.env', '.env.local'];
for (const file of envFiles) {
  const fullPath = path.join(ROOT_DIR, file);
  if (fs.existsSync(fullPath)) {
    dotenv.config({ path: fullPath, override: file === '.env.local' });
  }
}

function getEnvConfig() {
  const openaiApiKey = (process.env.OPENAI_API_KEY || '').trim();
  const openaiModel = (process.env.OPENAI_MODEL || 'gpt-4o-mini').trim();
  const llmProvider = (process.env.LLM_PROVIDER || 'openai').trim().toLowerCase();

  const mongodbUri = (process.env.MONGODB_URI || '').trim();
  const mongodbDbName = (process.env.MONGODB_DB_NAME || 'medisense').trim();
  const requireMongoDb = String(process.env.REQUIRE_MONGODB || '').toLowerCase() === 'true';
  const rawRagMin = Number(process.env.RAG_MIN_RELEVANCE_SCORE);
  const ragMinScore = Number.isFinite(rawRagMin) ? Math.min(0.85, Math.max(0.05, rawRagMin)) : 0.16;

  return {
    port: Number(process.env.PORT || 5000),
    clientUrl: (process.env.CLIENT_URL || 'http://localhost:5173').trim(),
    llmProvider,
    openaiApiKey,
    openaiModel,
    anthropicApiKey: (process.env.ANTHROPIC_API_KEY || '').trim(),
    claudeModel: (process.env.CLAUDE_MODEL || 'claude-sonnet-4-20250514').trim(),
    geminiApiKey: (process.env.GEMINI_API_KEY || '').trim(),
    geminiModel: (process.env.GEMINI_MODEL || 'gemini-2.5-flash').trim(),
    mongodbUri,
    mongodbDbName,
    requireMongoDb,
    ragMinScore
  };
}

function getConfigurationStatus() {
  const cfg = getEnvConfig();
  const openaiConfigured = Boolean(cfg.openaiApiKey);
  const mongoUriConfigured = Boolean(cfg.mongodbUri);
  const envFileExists = fs.existsSync(path.join(ROOT_DIR, '.env')) || fs.existsSync(path.join(ROOT_DIR, '.env.local'));

  const warnings = [];
  if (!openaiConfigured) {
    warnings.push('OPENAI_API_KEY is missing in .env. Set OPENAI_API_KEY to enable live OpenAI Responses API generation.');
  }
  if (!mongoUriConfigured) {
    warnings.push('MONGODB_URI is not set in .env. Defaulting to mongodb://127.0.0.1:27017/medisense when available.');
  }

  return {
    envFileExists,
    llmProvider: cfg.llmProvider,
    openaiConfigured,
    openaiModel: cfg.openaiModel,
    mongoUriConfigured,
    mongodbDbName: cfg.mongodbDbName,
    requireMongoDb: cfg.requireMongoDb,
    warnings
  };
}

module.exports = {
  getEnvConfig,
  getConfigurationStatus
};
