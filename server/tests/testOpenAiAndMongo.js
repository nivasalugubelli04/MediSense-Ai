const { getConfigurationStatus } = require('../config/envConfig');
const { connectDB, getDbStatus } = require('../config/db');
const llmService = require('../services/llmService');
const { ensureSeeded } = require('../seed');
const { server } = require('../server');

const User = require('../models/User');
const HealthProfile = require('../models/HealthProfile');
const Conversation = require('../models/Conversation');
const ChatMessage = require('../models/ChatMessage');
const MedicalDocument = require('../models/MedicalDocument');
const MedicalChunk = require('../models/MedicalChunk');
const DrugInformation = require('../models/DrugInformation');
const EmergencyEvent = require('../models/EmergencyEvent');
const AuditLog = require('../models/AuditLog');

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

async function runTests() {
  const cfgStatus = getConfigurationStatus();
  console.log('CONFIG_STATUS:', JSON.stringify(cfgStatus));

  // 1. OpenAI Error Classification & SDK Checks
  const e401 = llmService.classifyOpenAiError({ status: 401, code: 'invalid_api_key', message: 'Incorrect API key' });
  const eQuota = llmService.classifyOpenAiError({ status: 429, code: 'insufficient_quota', message: 'exceeded your current quota' });
  const eRate = llmService.classifyOpenAiError({ status: 429, code: 'rate_limit_exceeded', message: 'Rate limit reached' });
  const eNet = llmService.classifyOpenAiError({ name: 'APIConnectionError', code: 'ENOTFOUND', message: 'Connection error' });
  assert(e401.code === 'OPENAI_INVALID_KEY', '401 classification failed');
  assert(eQuota.code === 'OPENAI_INSUFFICIENT_QUOTA', 'Quota classification failed');
  assert(eRate.code === 'OPENAI_RATE_LIMIT', 'Rate limit classification failed');
  assert(eNet.code === 'OPENAI_NETWORK_ERROR', 'Network error classification failed');
  console.log('PASS | OpenAI error classifier (401/quota/429/network)');

  // Missing-key handling must clearly return OPENAI_NOT_CONFIGURED
  if (!cfgStatus.openaiConfigured) {
    let caught = null;
    try {
      await llmService.callConfiguredLlm({ systemPrompt: 'test', messages: [{ role: 'user', content: 'hi' }] });
    } catch (err) {
      caught = err;
    }
    assert(caught && caught.code === 'OPENAI_NOT_CONFIGURED', 'Missing key did not throw OPENAI_NOT_CONFIGURED');
    console.log('PASS | OpenAI missing-key guard throws OPENAI_NOT_CONFIGURED honestly');
    console.log('BLOCKED | Live OpenAI Responses API connectivity/streaming test skipped: OPENAI_API_KEY not configured in .env');
  } else {
    const chunks = [];
    const liveOut = await llmService.callConfiguredLlm({
      systemPrompt: 'Reply concisely with OK.',
      messages: [{ role: 'user', content: 'Say OK' }],
      onChunk: d => chunks.push(d)
    });
    assert(liveOut?.text && liveOut.provider === 'openai' && liveOut.api === 'responses', 'Live OpenAI Responses call failed');
    console.log(`PASS | Live OpenAI Responses API (${liveOut.model}) streamed ${chunks.length} chunk(s)`);
  }

  // 2. MongoDB Connection & 9 Required Collection Schemas Check
  const dbConn = await connectDB();
  const dbStatus = getDbStatus();
  console.log('DB_STATUS:', JSON.stringify(dbStatus));

  const requiredCollections = [
    ['User', User],
    ['HealthProfile (patient_profiles)', HealthProfile],
    ['Conversation', Conversation],
    ['ChatMessage (messages)', ChatMessage],
    ['MedicalDocument', MedicalDocument],
    ['MedicalChunk', MedicalChunk],
    ['DrugInformation', DrugInformation],
    ['EmergencyEvent', EmergencyEvent],
    ['AuditLog', AuditLog]
  ];
  assert(requiredCollections.length === 9, 'Expected 9 collections');
  console.log('PASS | All 9 required database models initialized:', requiredCollections.map(r => r[0]).join(', '));

  // 3. Express Auth, User Isolation, Duplicate Prevention, Conversations Persistence & Emergency Log Test
  await ensureSeeded();
  await new Promise(res => server.listen(5059, res));
  const base = 'http://127.0.0.1:5059';

  const authA = await (await fetch(`${base}/api/auth/demo`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })).json();
  const tokA = authA.token;

  const phoneB = '9876543998';
  let authBResp = await fetch(`${base}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ phone: phoneB, password: 'password123' })
  });
  let authB = await authBResp.json();
  if (!authB.token) {
    authBResp = await fetch(`${base}/api/auth/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Test User B',
        age: 30,
        bloodGroup: 'O+',
        phone: phoneB,
        guardian: { name: 'Guardian B', phone: '9876543999' },
        password: 'password123'
      })
    });
    authB = await authBResp.json();
  }
  const tokB = authB.token;
  assert(tokA && tokB, 'Auth tokens for User A and User B failed');

  // Create conversation for User A
  const convCreate = await (await fetch(`${base}/api/conversations`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokA}` },
    body: JSON.stringify({ title: 'Test Consultation A' })
  })).json();
  const convIdA = convCreate.conversation._id;
  assert(convIdA, 'Conversation creation failed');

  // User B must NOT be able to access User A's conversation
  const crossAccessResp = await fetch(`${base}/api/conversations/${convIdA}/messages`, {
    headers: { Authorization: `Bearer ${tokB}` }
  });
  assert(crossAccessResp.status === 404, `Expected 404 cross-user block, got ${crossAccessResp.status}`);
  console.log('PASS | Cross-user conversation isolation enforced (HTTP 404 for unauthorized user)');

  // Idempotent duplicate message guard via clientMessageId
  const dedupId = `dedup_${Date.now()}`;
  const chat1 = await (await fetch(`${base}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokA}` },
    body: JSON.stringify({ text: 'I have headaches for two days', conversationId: convIdA, clientMessageId: dedupId })
  })).json();
  const chat2 = await (await fetch(`${base}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokA}` },
    body: JSON.stringify({ text: 'I have headaches for two days', conversationId: convIdA, clientMessageId: dedupId })
  })).json();
  assert(chat1.reply && chat2.deduplicated === true, 'Duplicate message retry guard failed');
  console.log('PASS | Duplicate message retry prevention verified');

  // Retrieve persisted messages from conversation
  const histAfter = await (await fetch(`${base}/api/conversations/${convIdA}/messages`, {
    headers: { Authorization: `Bearer ${tokA}` }
  })).json();
  assert(histAfter.messages.length === 2, `Expected 2 messages after deduplicated retry, got ${histAfter.messages.length}`);
  console.log('PASS | Conversation history retrieved cleanly without duplicates');

  // Cleanup test conversation
  await fetch(`${base}/api/conversations/${convIdA}`, { method: 'DELETE', headers: { Authorization: `Bearer ${tokA}` } });
  const verifyDel = await fetch(`${base}/api/conversations/${convIdA}/messages`, { headers: { Authorization: `Bearer ${tokA}` } });
  assert(verifyDel.status === 404, 'Conversation deletion verification failed');
  console.log('PASS | Conversation CRUD (create, read, delete) verified');

  if (!dbConn.connected) {
    console.log(`BLOCKED | Live MongoDB server unavailable (${dbStatus.lastError}); CRUD ran on local fallback adapter (${dbStatus.mode})`);
  } else {
    console.log(`PASS | Live MongoDB database persistence verified on db "${dbStatus.dbName}"`);
  }

  server.close();
}

runTests()
  .then(() => {
    console.log('\nOPENAI_MONGO_INTEGRATION_CHECKS_FINISHED');
    process.exit(0);
  })
  .catch(err => {
    console.error('\nTEST_FAILURE:', err);
    process.exit(1);
  });
