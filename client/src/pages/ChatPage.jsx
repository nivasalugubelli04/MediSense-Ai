import { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { CONDITIONS, EMERGENCIES, LANGUAGES } from '../utils/constants';
import { apiFetch, getStoredToken } from '../utils/api';
import { runClientClinicalAgent } from '../utils/medicalDatasets';
import { parseTriad, detectUrgency } from '../utils/triadParser';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useVoiceInput } from '../hooks/useVoiceInput';
import TriadCard from '../components/TriadCard';
import CallingOverlay from '../components/CallingOverlay';

function formatTime(dateStr) {
  const d = dateStr ? new Date(dateStr) : new Date();
  return d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
}

function getFollowUps(reply = '', emergencyDetected = false) {
  if (emergencyDetected) {
    return ['Trigger SOS Now 🚨', 'Open SOS Page'];
  }
  if (reply.includes('---TRIAD START---')) {
    return ['New Consultation', 'Open SOS Page 🚨'];
  }
  const r = reply.toLowerCase();
  if (r.includes('which part of your') && r.includes('hand')) {
    return ['In the center of my hand', 'Center of my palm', 'Fingers or thumb', 'Wrist'];
  }
  if (r.includes('center of your') && r.includes('palm') && r.includes('press')) {
    return ['Yes, especially when pressing', 'Yes, hurts since yesterday', 'No, hurts only on grip'];
  }
  if (r.includes('where in your abdomen') || (r.includes('stomach') && r.includes('where'))) {
    return ['Upper stomach after eating', 'Lower right belly', 'All-over cramps since today'];
  }
  if (r.includes('where') && r.includes('headache')) {
    return ['Forehead & both temples, feels slightly dizzy', 'One side throbbing pain', 'Back of head / neck'];
  }
  if (r.includes('1–10') || r.includes('1-10') || (r.includes('severe') && !r.includes('pain 1-3'))) {
    return ['Mild (1-3), for 2 days', 'Moderate (4-6), for 2 days', 'Severe (7-10), started today'];
  }
  if (r.includes('how long')) {
    return ['Just started today', 'Since yesterday', 'For 2 days'];
  }
  return [];
}

export default function ChatPage() {
  const navigate = useNavigate();
  const { user, profile, getSocket } = useAuth();
  const { showToast } = useToast();

  const [messages, setMessages] = useState([]);
  const [conversations, setConversations] = useState([]);
  const [activeConversationId, setActiveConversationId] = useState(null);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [agentStatus, setAgentStatus] = useState(null);
  const [knowledgeInfo, setKnowledgeInfo] = useState(null);
  const [lastError, setLastError] = useState(null);
  const [language, setLanguage] = useState('en-IN');
  const [pendingImg, setPendingImg] = useState(null);
  const [showQuickChips, setShowQuickChips] = useState(true);
  const [followUps, setFollowUps] = useState([]);
  const [activeCall, setActiveCall] = useState(null);

  const msgsEndRef = useRef(null);
  const fileInputRef = useRef(null);
  const textareaRef = useRef(null);
  const messagesRef = useRef(messages);
  messagesRef.current = messages;

  const buildGreeting = useCallback(() => {
    const nm = user ? user.name.split(' ')[0] : '';
    const rk = profile?.riskLevel;
    const cs = profile
      ? CONDITIONS.filter(c => (profile.conditions || []).includes(c.id)).map(c => c.l).slice(0, 3).join(', ')
      : '';

    let g = `👋 Hello${nm ? ' ' + nm : ''}! I'm MediSense AI — an evidence-based healthcare information & triage assistant.`;
    if (profile && rk === 'HIGH') {
      g += `\n\n⚠️ You have a HIGH-RISK health profile${cs ? ' (' + cs + ')' : ''}. I consider your stored allergies, medications & history on every turn.`;
    } else if (profile && cs) {
      g += `\n\nYour stored profile includes: ${cs}.`;
    }
    g += `\n\nAsk about symptoms, diseases, medicines (openFDA/RxNorm), prevention, nutrition, mental wellness, or upload a symptom photo. Note: I provide educational health information, not a confirmed diagnosis or prescription.`;
    return g;
  }, [user, profile]);

  const loadConversationsAndHistory = useCallback(async (targetConvId = null) => {
    try {
      const [convData, histData] = await Promise.all([
        apiFetch('/api/conversations').catch(() => ({ conversations: [] })),
        apiFetch(targetConvId ? `/api/conversations/${targetConvId}/messages` : '/api/chat/history')
      ]);

      const convList = convData.conversations || [];
      setConversations(convList);
      const resolvedConvId = histData.conversation?._id || targetConvId || convList[0]?._id || null;
      setActiveConversationId(resolvedConvId ? String(resolvedConvId) : null);

      if (histData.messages && histData.messages.length > 0) {
        setMessages(histData.messages.map((m, idx) => ({
          id: m._id || idx,
          kind: 'msg',
          role: m.role,
          content: m.content,
          imageDataUrl: m.imageDataUrl,
          mlPrediction: m.mlPrediction || { agentName: m.agentName, citations: m.citations, emergencyDetected: m.emergencyDetected },
          createdAt: m.createdAt
        })));
        setShowQuickChips(false);
      } else {
        setMessages([{
          id: 'greeting',
          kind: 'msg',
          role: 'assistant',
          content: buildGreeting(),
          createdAt: new Date().toISOString()
        }]);
        setShowQuickChips(true);
      }
    } catch {
      setMessages([{
        id: 'greeting',
        kind: 'msg',
        role: 'assistant',
        content: buildGreeting(),
        createdAt: new Date().toISOString()
      }]);
    }
  }, [buildGreeting]);

  useEffect(() => {
    apiFetch('/api/knowledge/stats')
      .then(d => setKnowledgeInfo(d))
      .catch(() => {
        setKnowledgeInfo({
          rag: { totalChunks: 37 },
          llm: { configured: false, provider: 'openai', model: 'gpt-4o-mini', missingReason: 'Backend unreachable.' },
          db: { connected: false, mode: 'offline-localStorage', dbName: 'medisense' }
        });
      });
  }, []);

  useEffect(() => {
    if (!user) return;
    loadConversationsAndHistory();
  }, [user, loadConversationsAndHistory]);

  useEffect(() => {
    msgsEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, busy, agentStatus]);

  const handleNewConversation = useCallback(async () => {
    try {
      const created = await apiFetch('/api/conversations', {
        method: 'POST',
        body: JSON.stringify({ title: 'New Health Consultation' })
      });
      const newId = created.conversation?._id ? String(created.conversation._id) : null;
      if (newId) {
        setActiveConversationId(newId);
        setConversations(prev => [created.conversation, ...prev]);
      }
      setMessages([{
        id: 'greeting-' + Date.now(),
        kind: 'msg',
        role: 'assistant',
        content: buildGreeting(),
        createdAt: new Date().toISOString()
      }]);
      setFollowUps([]);
      setLastError(null);
      setShowQuickChips(true);
      showToast('🆕 Started a new consultation');
    } catch (err) {
      showToast(err.message || 'Could not create conversation.');
    }
  }, [buildGreeting, showToast]);

  const handleSelectConversation = useCallback(async (convId) => {
    if (!convId) return;
    setFollowUps([]);
    setLastError(null);
    await loadConversationsAndHistory(convId);
  }, [loadConversationsAndHistory]);

  const triggerEmergencySosNow = useCallback(async () => {
    try {
      showToast('🚨 Dispatching SOS to nearest hospital & guardian…');
      const lat = user?.location?.lat || 13.0827;
      const lng = user?.location?.lng || 80.2707;
      const res = await apiFetch('/api/sos', {
        method: 'POST',
        body: JSON.stringify({ lat, lng })
      });
      setActiveCall(res);
      showToast(`✅ SOS dispatched to ${res.hospital?.name || 'nearest hospital'}`);
    } catch (err) {
      showToast(err.message || 'Could not reach SOS server — please dial 112 or 108 directly.');
    }
  }, [user, showToast]);

  const streamTextIntoBubble = useCallback(async (streamId, fullText, extraMeta = {}) => {
    const words = String(fullText || '').split(/(\s+)/);
    let built = '';
    for (let i = 0; i < words.length; i++) {
      built += words[i];
      if (i % 4 === 0 || i === words.length - 1) {
        const snapshot = built;
        const isLast = i === words.length - 1;
        setMessages(prev => prev.map(m => (
          m.id === streamId
            ? { ...m, content: snapshot, streaming: !isLast, ...(isLast ? extraMeta : {}) }
            : m
        )));
        if (!isLast) await new Promise(r => setTimeout(r, 12));
      }
    }
  }, []);

  const streamViaSSE = useCallback(async (payload, streamId, token) => {
    const apiBase = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');
    const resp = await fetch(`${apiBase}/api/chat/stream`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify(payload)
    });
    const ct = resp.headers.get('content-type') || '';
    if (!resp.ok || !ct.includes('text/event-stream') || !resp.body) {
      throw new Error('SSE unavailable');
    }

    const reader = resp.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let finalPayload = null;

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const blocks = buffer.split('\n\n');
      buffer = blocks.pop() || '';
      for (const block of blocks) {
        const eventMatch = block.match(/^event:\s*(.+)$/m);
        const dataMatch = block.match(/^data:\s*(.+)$/m);
        if (!eventMatch || !dataMatch) continue;
        const ev = eventMatch[1].trim();
        const parsed = JSON.parse(dataMatch[1]);
        if (ev === 'step') {
          setAgentStatus({ step: parsed.step, label: parsed.label, detail: parsed.detail });
        } else if (ev === 'chunk') {
          setMessages(prev => prev.map(m => (
            m.id === streamId ? { ...m, content: parsed.fullText, streaming: true } : m
          )));
        } else if (ev === 'complete') {
          finalPayload = parsed;
        } else if (ev === 'error') {
          throw new Error(parsed.error || 'Stream error');
        }
      }
    }
    if (!finalPayload) throw new Error('Incomplete SSE stream');
    return finalPayload;
  }, []);

  const sendMessage = useCallback(async (overrideText, retryState = null) => {
    const txt = (overrideText !== undefined ? overrideText : input).trim();
    const imgSnap = retryState?.imgSnap || pendingImg;
    if ((!txt && !imgSnap) || busy) return;

    const clientMessageId = retryState?.clientMessageId || `cmsg_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

    setLastError(null);
    setInput('');
    if (textareaRef.current) textareaRef.current.style.height = 'auto';
    setShowQuickChips(false);
    setFollowUps([]);
    setPendingImg(null);

    const displayTxt = txt || '[Symptom image attached]';
    const userMsg = {
      id: Date.now() + '-u',
      kind: 'msg',
      role: 'user',
      content: displayTxt,
      imageDataUrl: imgSnap?.dataUrl || null,
      createdAt: new Date().toISOString()
    };

    const streamId = Date.now() + '-ai';
    const aiPlaceholder = {
      id: streamId,
      kind: 'msg',
      role: 'assistant',
      content: '',
      streaming: true,
      createdAt: new Date().toISOString()
    };

    if (!retryState) {
      setMessages(prev => [...prev, userMsg, aiPlaceholder]);
    } else {
      setMessages(prev => [...prev, aiPlaceholder]);
    }
    setBusy(true);
    setAgentStatus({ step: 1, label: 'Conversation Context Manager', detail: 'Loading conversation history & patient safety context…' });

    const payload = {
      text: txt,
      imageBase64: imgSnap?.base64 || null,
      mimeType: imgSnap?.mimeType || 'image/jpeg',
      imageMetrics: imgSnap?.metrics || null,
      language,
      conversationId: activeConversationId,
      clientMessageId
    };

    const socket = typeof getSocket === 'function' ? getSocket() : null;
    const token = getStoredToken() || '';
    const isRemoteToken = Boolean(token && !token.startsWith('local:'));

    const finalizeResponse = async (res, alreadyStreamed = false) => {
      if (res.conversationId) {
        setActiveConversationId(String(res.conversationId));
        apiFetch('/api/conversations')
          .then(d => { if (d.conversations) setConversations(d.conversations); })
          .catch(() => {});
      }
      if (alreadyStreamed) {
        setMessages(prev => prev.map(m => (
          m.id === streamId ? { ...m, content: res.reply, mlPrediction: res.mlPrediction, streaming: false } : m
        )));
      } else {
        await streamTextIntoBubble(streamId, res.reply, { mlPrediction: res.mlPrediction });
      }
      const isEmergency = Boolean(res.emergencyDetected || res.mlPrediction?.emergencyDetected || detectUrgency(res.reply) === 'H');
      if (isEmergency) {
        setMessages(prev => [...prev, {
          id: Date.now() + '-sos',
          kind: 'sos-cta',
          emergencyDetected: Boolean(res.emergencyDetected || res.mlPrediction?.emergencyDetected),
          nearestHospital: res.emergencyInfo?.nearestHospital || res.mlPrediction?.nearestHospital || null
        }]);
      }
      setFollowUps(getFollowUps(res.reply, Boolean(res.emergencyDetected)));
    };

    if (socket && socket.connected && isRemoteToken) {
      const requestId = `req_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      try {
        const res = await new Promise((resolve, reject) => {
          const timeoutId = setTimeout(() => { cleanup(); reject(new Error('Socket timeout')); }, 30000);
          const onStep = d => { if (d?.requestId === requestId) setAgentStatus({ step: d.step, label: d.label, detail: d.detail }); };
          const onChunk = d => {
            if (d?.requestId === requestId) {
              setMessages(prev => prev.map(m => (m.id === streamId ? { ...m, content: d.fullText, streaming: true } : m)));
            }
          };
          const onComplete = d => { if (d?.requestId === requestId) { cleanup(); resolve(d); } };
          const onError = d => { if (d?.requestId === requestId) { cleanup(); reject(new Error(d.error || 'Stream error')); } };
          function cleanup() {
            clearTimeout(timeoutId);
            socket.off('chat:agent_step', onStep);
            socket.off('chat:chunk', onChunk);
            socket.off('chat:complete', onComplete);
            socket.off('chat:error', onError);
          }
          socket.on('chat:agent_step', onStep);
          socket.on('chat:chunk', onChunk);
          socket.on('chat:complete', onComplete);
          socket.on('chat:error', onError);
          socket.emit('chat:send', { requestId, token, ...payload });
        });
        await finalizeResponse(res, true);
        setAgentStatus(null);
        setBusy(false);
        return;
      } catch {
        // Fall through to SSE / REST
      }
    }

    if (isRemoteToken) {
      try {
        const sseRes = await streamViaSSE(payload, streamId, token);
        await finalizeResponse(sseRes, true);
        setAgentStatus(null);
        setBusy(false);
        return;
      } catch {
        // Fall through cleanly
      }
    }

    try {
      setAgentStatus({ step: 3, label: 'RAG & Medical Source Retrieval', detail: 'Querying verified knowledge base…' });
      const res = await apiFetch('/api/chat', {
        method: 'POST',
        body: JSON.stringify(payload)
      });
      await finalizeResponse(res, false);
    } catch (err) {
      try {
        const localRes = runClientClinicalAgent({
          text: txt,
          imageBase64: imgSnap?.base64 || null,
          imageMetrics: imgSnap?.metrics || null,
          user,
          profile,
          history: messagesRef.current.filter(m => m.kind === 'msg'),
          language
        });
        await finalizeResponse(localRes, false);
      } catch {
        setMessages(prev => prev.filter(m => m.id !== streamId));
        setLastError({ message: err.message || 'Unable to reach medical assistant.', text: txt, imgSnap, clientMessageId });
      }
    } finally {
      setAgentStatus(null);
      setBusy(false);
    }
  }, [input, pendingImg, busy, user, profile, language, activeConversationId, getSocket, streamTextIntoBubble, streamViaSSE]);

  const { isRecording, supported: voiceSupported, toggleVoice } = useVoiceInput({
    lang: language,
    onInterim: (txt) => setInput(txt),
    onFinal: (finalTxt) => sendMessage(finalTxt)
  });

  function handleImageSelect(e) {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (ev) => {
      const dataUrl = ev.target.result;
      const base64 = dataUrl.split(',')[1];
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const maxDim = 960;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const s = maxDim / Math.max(width, height);
          width = Math.round(width * s);
          height = Math.round(height * s);
        }
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);

        let red = 0, total = 0;
        try {
          const pixels = ctx.getImageData(0, 0, width, height).data;
          for (let i = 0; i < pixels.length; i += 64) {
            if (pixels[i] > pixels[i + 1] + 35 && pixels[i] > pixels[i + 2] + 35 && pixels[i] > 110) red++;
            total++;
          }
        } catch {}

        setPendingImg({
          base64,
          dataUrl,
          mimeType: file.type || 'image/jpeg',
          label: `${file.name} (${Math.max(1, Math.round(file.size / 1024))}KB)`,
          metrics: { width, height, rednessRatio: total ? Number((red / total).toFixed(2)) : 0 }
        });
        showToast('📸 Image attached — describe it or just send!');
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  }

  async function handleClearCurrentChat() {
    const url = activeConversationId
      ? `/api/chat/history?conversationId=${encodeURIComponent(activeConversationId)}`
      : '/api/chat/history';
    try { await apiFetch(url, { method: 'DELETE' }); } catch {}
    setActiveConversationId(null);
    setConversations(prev => prev.filter(c => String(c._id) !== String(activeConversationId)));
    setMessages([{
      id: 'greeting-' + Date.now(),
      kind: 'msg',
      role: 'assistant',
      content: buildGreeting(),
      createdAt: new Date().toISOString()
    }]);
    setFollowUps([]);
    setLastError(null);
    setShowQuickChips(true);
  }

  if (!user) return null;

  const initials = user.name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);
  const risk = profile?.riskLevel || 'LOW';
  const condStr = profile
    ? [
        CONDITIONS.filter(c => (profile.conditions || []).includes(c.id)).map(c => c.l.split(' ').slice(1).join(' ')).join(', '),
        EMERGENCIES.filter(e => (profile.emergencies || []).includes(e.id)).map(e => e.l.split(' ').slice(1).join(' ')).join(', ')
      ].filter(Boolean).join(' · ') || 'No conditions on file'
    : 'No conditions on file';

  const socketActive = Boolean(typeof getSocket === 'function' && getSocket()?.connected);
  const openAiActive = Boolean(knowledgeInfo?.llm?.configured && knowledgeInfo?.llm?.provider === 'openai');
  const mongoActive = Boolean(knowledgeInfo?.db?.connected);
  const llmLabel = openAiActive
    ? `OpenAI Responses (${knowledgeInfo.llm.model})`
    : 'RAG Fallback (OpenAI key missing)';

  return (
    <div className="chat-wrap">
      {activeCall && (
        <CallingOverlay
          hospital={activeCall.hospital}
          guardian={user?.guardian}
          guardianAlert={activeCall.guardianAlert}
          medicalAlert={activeCall.medicalAlert}
          userName={user?.name}
          onEndCall={() => setActiveCall(null)}
        />
      )}

      <div className="chat-subhdr">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <button type="button" className="hdr-btn" onClick={() => navigate('/sos')} aria-label="Back to SOS">←</button>
          <div className="logo">
            <span className="lx">✚</span><span className="lm">MEDI</span><span className="ls">SENSE</span><span className="ldot" />
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <select
            className="lang-select"
            value={language}
            onChange={e => setLanguage(e.target.value)}
            aria-label="Select voice and AI language"
          >
            {LANGUAGES.map(l => <option key={l.code} value={l.code}>{l.label}</option>)}
          </select>
          <button type="button" className="hdr-btn" onClick={handleClearCurrentChat} aria-label="Clear chat" title="Delete Chat">🗑️</button>
          <button type="button" className="hdr-btn" onClick={() => navigate('/blood')} aria-label="Open Blood Network" title="Blood Network">🩸</button>
          <button type="button" className="hdr-btn" onClick={() => navigate('/profile')} aria-label="Open profile" title="Health Profile">👤</button>
        </div>
      </div>

      <div className="agent-banner">
        <div>
          <span className="agent-live-dot" />
          {socketActive ? 'WebSocket Stream' : 'SSE / Live'} · {llmLabel}
        </div>
        <div>
          🗄️ {mongoActive ? `MongoDB (${knowledgeInfo.db.dbName})` : 'Fallback DB'} · 📚 {knowledgeInfo?.rag?.totalChunks || 37} RAG Chunks
        </div>
      </div>

      {knowledgeInfo && (!openAiActive || !mongoActive) && (
        <div className="config-warn-bar">
          ⚠️ Setup Required for Full Production Mode:{' '}
          {!openAiActive ? 'Configure your OpenAI key in backend .env (currently using verified RAG retrieval fallback). ' : ''}
          {!mongoActive ? 'Start local MongoDB or configure Atlas connection in backend .env.' : ''}
        </div>
      )}

      <div className="conv-bar">
        <select
          className="conv-select"
          value={activeConversationId || ''}
          onChange={e => handleSelectConversation(e.target.value)}
          aria-label="Previous conversations"
        >
          <option value="">Current Consultation ({messages.filter(m => m.kind === 'msg').length} msgs)</option>
          {conversations.map(c => (
            <option key={c._id} value={String(c._id)}>
              💬 {c.title || 'Health Consultation'} ({c.messageCount || 0} msgs)
            </option>
          ))}
        </select>
        <button type="button" className="conv-new-btn" onClick={handleNewConversation}>
          + New Chat
        </button>
      </div>

      <div className="ptb" onClick={() => navigate('/profile')} role="button" tabIndex={0}>
        <div className="ptb-av">{initials}</div>
        <div className="ptb-info">
          <div className="ptb-nm">{user.name}</div>
          <div className="ptb-cn">{condStr}</div>
        </div>
        <div className={`ptb-rk r${risk[0]}`}>{risk}</div>
      </div>

      <div className="msgs">
        {messages.map(item => {
          if (item.kind === 'sos-cta') {
            return (
              <div key={item.id} className="sos-card-inline">
                <div className="sos-card-inline-t">
                  🚨 {item.emergencyDetected ? 'Emergency Warning Detected — Act Immediately' : 'Urgent Clinical Warning'}
                </div>
                <div className="sos-card-inline-s">
                  {item.nearestHospital
                    ? `Nearest mapped hospital: ${item.nearestHospital.name}${item.nearestHospital.phone ? ' (' + item.nearestHospital.phone + ')' : ''}. `
                    : ''}
                  Emergency services have NOT been contacted automatically. Tap below to dispatch SOS or call 112 / 108 directly.
                </div>
                <div className="sos-actions">
                  <button type="button" className="sos-btn-dispatch" onClick={triggerEmergencySosNow}>
                    🚨 Dispatch MediSense SOS Now
                  </button>
                  <a className="sos-btn-call" href="tel:112">📞 Call 112</a>
                  <a className="sos-btn-call" href="tel:108">🚑 Call 108</a>
                  <button type="button" className="sos-btn-call" onClick={() => navigate('/sos')}>Open SOS Screen</button>
                </div>
              </div>
            );
          }

          const isU = item.role === 'user';
          if (isU) {
            return (
              <div key={item.id} className="mr ur">
                <div className="bub bu">
                  {item.imageDataUrl && <img className="img-prev" src={item.imageDataUrl} alt="Symptom attachment" />}
                  <div style={{ whiteSpace: 'pre-wrap' }}>{item.content}</div>
                  <div className="bts">{formatTime(item.createdAt)}</div>
                </div>
                <div className="av av-u">🙂</div>
              </div>
            );
          }

          const parsed = !item.streaming ? parseTriad(item.content) : null;
          const urg = detectUrgency(item.content);
          const borderStyle = urg === 'H'
            ? { borderLeft: '3px solid var(--d)' }
            : urg === 'M'
              ? { borderLeft: '3px solid var(--w)' }
              : urg === 'L'
                ? { borderLeft: '3px solid var(--g)' }
                : {};
          const inlineCitations = !parsed ? (item.mlPrediction?.citations || []) : [];
          const llmErrMsg = item.mlPrediction?.llmError?.code && item.mlPrediction.llmError.code !== 'OPENAI_NOT_CONFIGURED'
            ? item.mlPrediction.llmError.message
            : null;

          return (
            <div key={item.id} className="mr">
              <div className="av av-ai">✚</div>
              <div className="bub bai" style={borderStyle}>
                {urg === 'H' && <div className="ub uH"><span>🔴 HIGH URGENCY / EMERGENCY</span></div>}
                {urg === 'M' && <div className="ub uM"><span>🟠 MEDIUM URGENCY</span></div>}
                {urg === 'L' && <div className="ub uL"><span>🟢 LOW URGENCY</span></div>}

                {llmErrMsg && (
                  <div style={{ fontSize: 11, color: '#92400E', background: '#FEF3C7', padding: '5px 8px', borderRadius: 6, marginBottom: 6 }}>
                    ⚠️ {llmErrMsg} (showing verified RAG retrieval fallback)
                  </div>
                )}

                {parsed ? (
                  <>
                    {parsed.preTxt && <div style={{ whiteSpace: 'pre-wrap', marginBottom: 8 }}>{parsed.preTxt}</div>}
                    <TriadCard parsed={parsed} mlPrediction={item.mlPrediction} />
                    {parsed.postTxt && (
                      <div style={{ fontSize: 10.5, color: 'var(--t3)', marginTop: 8 }}>{parsed.postTxt}</div>
                    )}
                  </>
                ) : (
                  <>
                    <div style={{ whiteSpace: 'pre-wrap' }}>
                      {item.content || (item.streaming ? 'Retrieving medical evidence…' : '')}
                      {item.streaming ? ' ▍' : ''}
                    </div>
                    {inlineCitations.length > 0 && !item.streaming && (
                      <div className="triad tInfo" style={{ marginTop: 10 }}>
                        <div className="triad-t">📚 Verified References</div>
                        <div className="cite-list">
                          {inlineCitations.map((c, idx) => (
                            <div key={idx} className="cite-item">
                              <span>[{idx + 1}] </span>
                              {c.url ? (
                                <a href={c.url} target="_blank" rel="noopener noreferrer">{c.title}</a>
                              ) : (
                                <strong>{c.title}</strong>
                              )}
                              <span className="cite-src"> — {c.source}{c.publishedDate ? ` (${c.publishedDate})` : ''}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                    {item.mlPrediction?.agentName && !item.streaming && (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
                        <span className="ml-pill">🤖 {item.mlPrediction.agentName} · {item.mlPrediction.engine || 'rag'}</span>
                        {item.mlPrediction?.nluSummary?.bodyLocation && (
                          <span className="ml-pill">🧭 Focus: {item.mlPrediction.nluSummary.bodyLocation}</span>
                        )}
                        {item.mlPrediction?.historyNotes?.length > 0 && (
                          <span className="ml-pill">🩺 History Applied</span>
                        )}
                      </div>
                    )}
                  </>
                )}
                <div className="bts">{formatTime(item.createdAt)}</div>
              </div>
            </div>
          );
        })}

        {busy && agentStatus && (
          <div className="agent-step-box">
            <span>🤖</span>
            <div>
              <strong>Step {agentStatus.step}/5 — {agentStatus.label}:</strong> {agentStatus.detail}
            </div>
          </div>
        )}

        {busy && (
          <div className="tr">
            <div className="av av-ai">✚</div>
            <div className="tbub">
              <div className="td" /><div className="td" /><div className="td" />
              <span style={{ fontSize: 11, color: 'var(--t3)', fontStyle: 'italic', marginLeft: 4 }}>Retrieving medical knowledge…</span>
            </div>
          </div>
        )}

        {lastError && (
          <div className="retry-box">
            <span>⚠️ {lastError.message}</span>
            <button type="button" className="retry-btn" onClick={() => sendMessage(lastError.text, lastError)}>
              ↻ Retry
            </button>
          </div>
        )}

        <div ref={msgsEndRef} />
      </div>

      {followUps.length > 0 && (
        <div className="fup-row">
          {followUps.map((f, i) => (
            <button
              key={i}
              type="button"
              className="fup-btn"
              onClick={() => {
                if (f === 'Trigger SOS Now 🚨') triggerEmergencySosNow();
                else if (f === 'Open SOS Page 🚨' || f === 'Open SOS Page') navigate('/sos');
                else if (f === 'New Consultation') handleNewConversation();
                else sendMessage(f);
              }}
            >
              {f}
            </button>
          ))}
        </div>
      )}

      {showQuickChips && (
        <div className="qpw">
          <div className="qpl">Try asking about symptoms, medicines, diseases, prevention, or emergencies:</div>
          <div className="qpcs">
            <button type="button" className="qpc" onClick={() => sendMessage('I have been experiencing headaches for two days')}>🤕 Headache (2 days)</button>
            <button type="button" className="qpc" onClick={() => sendMessage('What are the uses, side effects and precautions for Metformin?')}>💊 Metformin Info</button>
            <button type="button" className="qpc" onClick={() => sendMessage('What are the symptoms and warning signs of dengue?')}>🦟 Dengue Disease</button>
            <button type="button" className="qpc" onClick={() => sendMessage('How can I prevent type 2 diabetes and high blood pressure?')}>🥗 Prevention &amp; Diet</button>
            <button type="button" className="qpc" onClick={() => sendMessage('Chest tightness and difficulty breathing')}>🚨 Emergency Check</button>
            <button type="button" className="qpc" onClick={() => sendMessage('What is normal blood pressure and resting heart rate?')}>🫀 Vitals &amp; Anatomy</button>
          </div>
        </div>
      )}

      {pendingImg && (
        <div style={{ padding: '6px 14px', background: 'var(--sur)', borderTop: '1px solid var(--brd2)' }}>
          <div className="img-preview-wrap">
            <img className="img-preview-thumb" src={pendingImg.dataUrl} alt="preview" />
            <button type="button" className="img-preview-rm" onClick={() => setPendingImg(null)} aria-label="Remove image">✕</button>
          </div>
          <div style={{ fontSize: 10.5, color: 'var(--t3)' }}>{pendingImg.label}</div>
        </div>
      )}

      <div className="idock">
        <div className="irow">
          <button type="button" className="sosm" onClick={() => navigate('/sos')} aria-label="Emergency SOS">🚨</button>
          <textarea
            ref={textareaRef}
            className="ci"
            rows={1}
            value={input}
            onChange={e => {
              setInput(e.target.value);
              e.target.style.height = 'auto';
              e.target.style.height = Math.min(e.target.scrollHeight, 82) + 'px';
            }}
            onKeyDown={e => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                sendMessage();
              }
            }}
            placeholder={isRecording ? 'Listening… speak clearly' : 'Ask about symptoms, diseases, medicines, prevention, or first aid…'}
          />
          <button type="button" className="sb" onClick={() => sendMessage()} disabled={busy} aria-label="Send message">➤</button>
        </div>

        <div className="media-row">
          <button type="button" className="media-btn" onClick={() => fileInputRef.current?.click()}>
            📸 <span>Image</span>
          </button>
          <button
            type="button"
            className={`media-btn${isRecording ? ' recording' : ''}`}
            style={{ opacity: voiceSupported ? 1 : 0.45 }}
            onClick={toggleVoice}
          >
            🎙️ <span>{isRecording ? 'Stop' : 'Voice'}</span>
          </button>
          <input ref={fileInputRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={handleImageSelect} />
        </div>
        <div className="cft">MediSense AI (OpenAI Responses + RAG + WHO/CDC/MedlinePlus/openFDA/PubMed) · Not medical advice</div>
      </div>
    </div>
  );
}
