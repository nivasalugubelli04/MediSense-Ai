import { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { CONDITIONS, EMERGENCIES, LANGUAGES } from '../utils/constants';
import { apiFetch } from '../utils/api';
import { parseTriad, detectUrgency } from '../utils/triadParser';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useVoiceInput } from '../hooks/useVoiceInput';
import TriadCard from '../components/TriadCard';

function formatTime(dateStr) {
  const d = dateStr ? new Date(dateStr) : new Date();
  return d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
}

function getFollowUps(reply = '') {
  if (reply.includes('---TRIAD START---')) {
    return ['Tell me more', 'Different symptom', 'Go to SOS 🚨'];
  }
  const r = reply.toLowerCase();
  if (r.includes('pain') && !r.includes('1-10') && !r.includes('1–10')) {
    return ['Pain 1-3 (mild)', 'Pain 4-6 (moderate)', 'Pain 7-10 (severe)'];
  }
  if (r.includes('1-10') || r.includes('1–10')) {
    return ['Pain 1-3 (mild)', 'Pain 4-6 (moderate)', 'Pain 7-10 (severe)'];
  }
  if (r.includes('how long')) {
    return ['Just started', 'Few hours', '1-2 days', '3+ days'];
  }
  if (r.includes('fever')) {
    return ['Yes, have fever', 'No fever', 'Low-grade fever'];
  }
  if (r.includes('nausea') || r.includes('vomit')) {
    return ['Yes, vomiting', 'Nausea only', 'Neither'];
  }
  return [];
}

function buildOfflineFallback(txt, user, profile) {
  const t = (txt || '').toLowerCase();
  const hasMI = profile?.emergencies?.includes('mi');
  const hasDM = profile?.conditions?.includes('diabetes');
  const nm = user?.name ? user.name.split(' ')[0] : 'there';

  if (hasMI && /chest|breath|arm|jaw/.test(t)) {
    return `---TRIAD START---\n🔴 RISK LEVEL: HIGH\n${nm} has Heart Attack history — chest symptoms are CRITICAL.\n\n💡 HEALTH TIPS:\n• STOP all activity immediately\n• Loosen tight clothing\n• Chew Aspirin 325mg if not allergic to it\n\n⚡ URGENCY: CRITICAL — call 108 or use SOS NOW\n---TRIAD END---\n⚠️ Not medical advice.`;
  }
  if (/chest|breath|heart/.test(t)) {
    return `---TRIAD START---\n🔴 RISK LEVEL: HIGH\nChest/breathing symptoms need immediate evaluation.\n\n💡 HEALTH TIPS:\n• Stop all activity\n• Loosen clothing\n• Do not drive yourself\n\n⚡ URGENCY: CRITICAL — go to ER immediately\n---TRIAD END---\n⚠️ Not medical advice.`;
  }
  if (hasDM && /dizzy|shak|sweat|confus/.test(t)) {
    return `---TRIAD START---\n🟠 RISK LEVEL: MEDIUM\nDiabetic patient — possible hypoglycemia.\n\n💡 HEALTH TIPS:\n• Check blood glucose NOW\n• Take 15g fast carbs if <70mg/dL\n• Rest and recheck in 15 minutes\n\n⚡ URGENCY: HIGH — see doctor today if not improving\n---TRIAD END---\n⚠️ Not medical advice.`;
  }
  return 'Connection issue. Please describe symptoms again or use SOS for emergencies.';
}

export default function ChatPage() {
  const navigate = useNavigate();
  const { user, profile } = useAuth();
  const { showToast } = useToast();

  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [language, setLanguage] = useState('en-IN');
  const [pendingImg, setPendingImg] = useState(null);
  const [showQuickChips, setShowQuickChips] = useState(true);
  const [followUps, setFollowUps] = useState([]);

  const msgsEndRef = useRef(null);
  const fileInputRef = useRef(null);
  const textareaRef = useRef(null);

  const buildGreeting = useCallback(() => {
    const nm = user ? user.name.split(' ')[0] : '';
    const rk = profile?.riskLevel;
    const cs = profile
      ? CONDITIONS.filter(c => (profile.conditions || []).includes(c.id)).map(c => c.l).slice(0, 3).join(', ')
      : '';

    let g = `👋 Hello${nm ? ' ' + nm : ''}! I'm Medi-Sense AI, your health assistant.`;
    if (profile && rk === 'HIGH') {
      g += `\n\n⚠️ You're a HIGH-RISK patient${cs ? ' with ' + cs : ''}. I have your full medical history and will respond accordingly — I'll escalate faster.`;
    } else if (profile && cs) {
      g += `\n\nYour profile: ${cs}. I'll personalise responses to your history.`;
    } else {
      g += `\n\nTip: Set up your health profile for smarter AI triage.`;
    }
    g += '\n\nWhat symptoms are you experiencing today?\n\n💡 You can also 📸 upload a symptom photo or 🎙️ speak your symptoms using the buttons below.';
    return g;
  }, [user, profile]);

  useEffect(() => {
    if (!user) return;
    apiFetch('/api/chat/history')
      .then(data => {
        if (data.messages && data.messages.length > 0) {
          setMessages(data.messages.map((m, idx) => ({
            id: m._id || idx,
            kind: 'msg',
            role: m.role,
            content: m.content,
            imageDataUrl: m.imageDataUrl,
            mlPrediction: m.mlPrediction,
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
      })
      .catch(() => {
        setMessages([{
          id: 'greeting',
          kind: 'msg',
          role: 'assistant',
          content: buildGreeting(),
          createdAt: new Date().toISOString()
        }]);
      });
  }, [user, buildGreeting]);

  useEffect(() => {
    msgsEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, busy]);

  const sendMessage = useCallback(async (overrideText) => {
    const txt = (overrideText !== undefined ? overrideText : input).trim();
    const imgSnap = pendingImg;
    if ((!txt && !imgSnap) || busy) return;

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

    const nextItems = [userMsg];

    // Client-side medical history alerts before AI replies
    if (user && profile && txt) {
      const lower = txt.toLowerCase();
      if ((profile.emergencies || []).includes('mi') && /chest|breath|arm|jaw|pressure|tight|squeeze/.test(lower)) {
        nextItems.push({
          id: Date.now() + '-ha',
          kind: 'history-alert',
          text: `${user.name.split(' ')[0]} has Heart Attack history — chest/breathing symptoms are CRITICAL. Consider SOS now.`
        });
      } else if ((profile.emergencies || []).includes('stroke_e') && /head|numb|confus|vision|dizzy|speak/.test(lower)) {
        nextItems.push({
          id: Date.now() + '-ha',
          kind: 'history-alert',
          text: 'Stroke history detected — these symptoms may indicate TIA/recurrence. Emergency care now.'
        });
      } else if ((profile.conditions || []).includes('diabetes') && /dizzy|shak|sweat|confus|thirst/.test(lower)) {
        nextItems.push({
          id: Date.now() + '-ha',
          kind: 'history-alert',
          text: 'Diabetic patient. Check blood sugar immediately — may be hypoglycemia.'
        });
      }
    }

    setMessages(prev => [...prev, ...nextItems]);
    setBusy(true);

    try {
      const res = await apiFetch('/api/chat', {
        method: 'POST',
        body: JSON.stringify({
          text: txt,
          imageBase64: imgSnap?.base64 || null,
          mimeType: imgSnap?.mimeType || 'image/jpeg',
          imageMetrics: imgSnap?.metrics || null,
          language
        })
      });

      const aiMsg = {
        id: Date.now() + '-ai',
        kind: 'msg',
        role: 'assistant',
        content: res.reply,
        mlPrediction: res.mlPrediction,
        createdAt: new Date().toISOString()
      };

      const urg = detectUrgency(res.reply);
      const added = [aiMsg];
      if (urg === 'H') {
        added.push({ id: Date.now() + '-sos', kind: 'sos-cta' });
      }
      setMessages(prev => [...prev, ...added]);
      setFollowUps(getFollowUps(res.reply));
    } catch {
      const fallbackText = imgSnap
        ? "I couldn't analyse the image. Please describe the wound or symptom in text."
        : buildOfflineFallback(txt, user, profile);

      setMessages(prev => [...prev, {
        id: Date.now() + '-fb',
        kind: 'msg',
        role: 'assistant',
        content: fallbackText,
        createdAt: new Date().toISOString()
      }]);
    } finally {
      setBusy(false);
    }
  }, [input, pendingImg, busy, user, profile, language]);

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

  async function handleDifferentSymptom() {
    try { await apiFetch('/api/chat/history', { method: 'DELETE' }); } catch {}
    setMessages([{
      id: 'greeting-' + Date.now(),
      kind: 'msg',
      role: 'assistant',
      content: buildGreeting(),
      createdAt: new Date().toISOString()
    }]);
    setFollowUps([]);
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

  return (
    <div className="chat-wrap">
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
          <button type="button" className="hdr-btn" onClick={() => navigate('/blood')} aria-label="Open Blood Network" title="Blood Network">🩸</button>
          <button type="button" className="hdr-btn" onClick={() => navigate('/profile')} aria-label="Open profile" title="Health Profile">👤</button>
        </div>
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
          if (item.kind === 'history-alert') {
            return (
              <div key={item.id} className="ha">
                <div className="ha-t">⚠️ Medical History Alert</div>
                <div className="ha-b">{item.text}</div>
              </div>
            );
          }

          if (item.kind === 'sos-cta') {
            return (
              <div key={item.id} className="sn">
                <button type="button" className="sn-i" onClick={() => navigate('/sos')}>
                  <div className="sn-t">🚨 High Risk Detected</div>
                  <div className="sn-s">Tap to call hospital + alert guardian</div>
                </button>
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

          const parsed = parseTriad(item.content);
          const urg = detectUrgency(item.content);
          const borderStyle = urg === 'H'
            ? { borderLeft: '3px solid var(--d)' }
            : urg === 'M'
              ? { borderLeft: '3px solid var(--w)' }
              : urg === 'L'
                ? { borderLeft: '3px solid var(--g)' }
                : {};

          return (
            <div key={item.id} className="mr">
              <div className="av av-ai">✚</div>
              <div className="bub bai" style={borderStyle}>
                {urg === 'H' && <div className="ub uH"><span>🔴 HIGH URGENCY</span></div>}
                {urg === 'M' && <div className="ub uM"><span>🟠 MEDIUM URGENCY</span></div>}
                {urg === 'L' && <div className="ub uL"><span>🟢 LOW URGENCY</span></div>}

                {parsed ? (
                  <>
                    {parsed.preTxt && <div style={{ whiteSpace: 'pre-wrap', marginBottom: 8 }}>{parsed.preTxt}</div>}
                    <TriadCard parsed={parsed} mlPrediction={item.mlPrediction} />
                    {parsed.postTxt && (
                      <div style={{ fontSize: 10.5, color: 'var(--t3)', marginTop: 8 }}>{parsed.postTxt}</div>
                    )}
                  </>
                ) : (
                  <div style={{ whiteSpace: 'pre-wrap' }}>{item.content}</div>
                )}
                <div className="bts">{formatTime(item.createdAt)}</div>
              </div>
            </div>
          );
        })}

        {busy && (
          <div className="tr">
            <div className="av av-ai">✚</div>
            <div className="tbub">
              <div className="td" /><div className="td" /><div className="td" />
              <span style={{ fontSize: 11, color: 'var(--t3)', fontStyle: 'italic', marginLeft: 4 }}>Analysing…</span>
            </div>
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
                if (f === 'Go to SOS 🚨') navigate('/sos');
                else if (f === 'Different symptom') handleDifferentSymptom();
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
          <div className="qpl">Quick start — tap a symptom:</div>
          <div className="qpcs">
            <button type="button" className="qpc" onClick={() => sendMessage('I have a high fever since yesterday')}>🤒 Fever</button>
            <button type="button" className="qpc" onClick={() => sendMessage('Chest tightness and difficulty breathing')}>💔 Chest</button>
            <button type="button" className="qpc" onClick={() => sendMessage('Severe stomach pain and nausea')}>🤢 Stomach</button>
            <button type="button" className="qpc" onClick={() => sendMessage('Severe headache for a few hours')}>🤕 Headache</button>
            <button type="button" className="qpc" onClick={() => sendMessage('Feeling dizzy, blood sugar may be low')}>💉 Sugar</button>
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
            placeholder={isRecording ? 'Listening… speak your symptoms in English' : 'Describe your symptoms…'}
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
        <div className="cft">Powered by Claude AI · Not medical advice</div>
      </div>
    </div>
  );
}
