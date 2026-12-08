import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { CONDITIONS, EMERGENCIES } from '../utils/constants';
import { apiFetch } from '../utils/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export default function ProfilePage() {
  const navigate = useNavigate();
  const { user, profile, loginSuccess, socketTick } = useAuth();
  const { showToast } = useToast();

  const [sessions, setSessions] = useState([]);
  const [activeBloodReq, setActiveBloodReq] = useState(null);

  useEffect(() => {
    if (!user) return;
    apiFetch('/api/sessions')
      .then(data => setSessions(data.sessions || []))
      .catch(() => {});
    apiFetch(`/api/blood/donors?bloodGroup=${encodeURIComponent(user.bloodGroup)}`)
      .then(data => setActiveBloodReq(data.activeRequest || null))
      .catch(() => {});
  }, [user, socketTick]);

  if (!user) return null;

  const risk = profile?.riskLevel || 'LOW';
  const rColor = risk === 'HIGH' ? 'var(--d)' : risk === 'MEDIUM' ? 'var(--w)' : 'var(--g)';
  const rBg = risk === 'HIGH' ? 'var(--dp)' : risk === 'MEDIUM' ? 'var(--wp)' : 'var(--gp)';
  const initials = user.name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);

  const condList = profile ? CONDITIONS.filter(c => (profile.conditions || []).includes(c.id)) : [];
  const emgList = profile ? EMERGENCIES.filter(e => (profile.emergencies || []).includes(e.id)) : [];
  const medsList = profile?.medications || [];

  async function handleCancelBlood() {
    try {
      await apiFetch('/api/blood/cancel', {
        method: 'POST',
        body: JSON.stringify({ requestId: activeBloodReq?.id })
      });
      setActiveBloodReq(null);
      showToast('Blood request cancelled.');
    } catch (err) {
      showToast(err.message);
    }
  }

  async function handleResetDemo() {
    try {
      const data = await apiFetch('/api/auth/demo', { method: 'POST', body: '{}' });
      loginSuccess(data);
      showToast('🚀 Switched to Demo Patient: Arjun Kumar');
    } catch (err) {
      showToast(err.message);
    }
  }

  return (
    <>
      <div className="page-hdr">
        <div className="page-hdr-inner">
          <div>
            <h1>My Health Profile</h1>
            <p>Persistent health record &amp; triage history</p>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="hdr-btn" onClick={() => navigate('/sos')}>🚨 SOS</button>
            <button type="button" className="hdr-btn" onClick={() => navigate('/chat')}>💬 Chat</button>
            <button type="button" className="hdr-btn" onClick={() => navigate('/blood')}>🩸 Blood</button>
            <button type="button" className="hdr-btn" onClick={() => navigate('/profile-setup')}>✏️ Edit</button>
          </div>
        </div>
      </div>

      <div className="container">
        <div className="prof-grid">
          <div className="pavc">
            <div className="pavc-c">{initials}</div>
            <div>
              <div className="pac-nm">{user.name}</div>
              <div className="pac-sb">{user.age} yrs · {user.gender || '—'} · {user.bloodGroup || '—'}</div>
              <div className="pac-rk" style={{ background: rBg, color: rColor }}>
                <span style={{ width: 7, height: 7, borderRadius: '50%', background: rColor, display: 'inline-block' }} />
                &nbsp;{risk} RISK
              </div>
            </div>
          </div>

          {user.guardian && (
            <div className="gsec">
              <div className="gs-t">🛡️ Guardian Contact</div>
              <div className="gs-card">
                <div className="gs-ico">👨‍👩‍👧</div>
                <div>
                  <div className="gs-nm">{user.guardian.name}</div>
                  <div className="gs-ph">+91 {user.guardian.phone}</div>
                  <div className="gs-sms">📱 Alerted on every SOS</div>
                </div>
              </div>
            </div>
          )}

          <div className="blood-need-card">
            <div className="bnc-t">🩸 Blood Donation</div>
            <div className="bnc-info">
              Blood group: <strong>{user.bloodGroup || 'Not set'}</strong>
              {activeBloodReq ? (
                <><br />🔴 Active blood request broadcast to nearby donors.</>
              ) : (
                <><br />Tap to broadcast an urgent blood request to nearby matching donors.</>
              )}
            </div>
            <button
              type="button"
              className={`bnc-btn${activeBloodReq ? ' active' : ''}`}
              onClick={() => navigate('/blood')}
            >
              {activeBloodReq ? '✅ Request Active — View Donors →' : '🩸 I Need Blood →'}
            </button>
            {activeBloodReq && (
              <button type="button" className="bnc-cancel" onClick={handleCancelBlood}>
                Cancel Request
              </button>
            )}
          </div>

          <div className="card">
            <div className="pc-t">📊 Overview</div>
            <div className="pc-sr">
              <div className="pc-s"><div className="pc-sv">{condList.length}</div><div className="pc-sl">Conditions</div></div>
              <div className="pc-s"><div className="pc-sv">{emgList.length}</div><div className="pc-sl">Emergencies</div></div>
              <div className="pc-s"><div className="pc-sv">{medsList.length}</div><div className="pc-sl">Medications</div></div>
              <div className="pc-s"><div className="pc-sv">{sessions.length}</div><div className="pc-sl">Sessions</div></div>
            </div>
            {user.phone && <div style={{ fontSize: 12, color: 'var(--t2)', marginBottom: 4 }}>📱 +91 {user.phone}</div>}
            {profile?.allergies && (
              <div style={{ fontSize: 12, color: 'var(--dd)' }}>
                ⚠️ Allergies: <strong>{profile.allergies}</strong>
              </div>
            )}
          </div>

          <div className="card">
            <div className="pc-t">🏥 Chronic Conditions</div>
            {condList.length > 0 ? (
              condList.map(c => <span key={c.id} className="ct ctd">{c.l}</span>)
            ) : (
              <span style={{ fontSize: 12, color: 'var(--t3)' }}>None</span>
            )}
          </div>

          <div className="card">
            <div className="pc-t">💊 Medications</div>
            {medsList.length > 0 ? (
              medsList.map((m, i) => <span key={i} className="mt">💊 {m}</span>)
            ) : (
              <span style={{ fontSize: 12, color: 'var(--t3)' }}>None</span>
            )}
          </div>

          <div className="card">
            <div className="pc-t">🚨 Past Emergencies</div>
            {emgList.length > 0 ? (
              emgList.map(e => (
                <div key={e.id} className="hi">
                  <div className="hid hidH" />
                  <div>
                    <div className="hi-t">{e.l}</div>
                    <div className="hi-d">On record</div>
                    <div className="hi-n">On record — AI auto-escalates, flags CRITICAL for related symptoms</div>
                  </div>
                </div>
              ))
            ) : (
              <div style={{ fontSize: 12, color: 'var(--t3)', padding: '4px 0' }}>None recorded</div>
            )}
          </div>

          <div className="card">
            <div className="pc-t">📋 Recent Sessions</div>
            {sessions.length > 0 ? (
              sessions.slice(0, 5).map((s, i) => (
                <div key={s._id || i} className="hi">
                  <div className={`hid hid${(s.risk || 'LOW')[0]}`} />
                  <div>
                    <div className="hi-t">{s.summary}</div>
                    <div className="hi-d">
                      {new Date(s.ts).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}
                    </div>
                    <div className="hi-n">Urgency: {s.risk}</div>
                  </div>
                </div>
              ))
            ) : (
              <div style={{ fontSize: 12, color: 'var(--t3)', padding: '4px 0' }}>No sessions yet</div>
            )}
          </div>
        </div>

        <div style={{ marginTop: 18, display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button type="button" className="btn-p" style={{ flex: 1, minWidth: 220 }} onClick={() => navigate('/signup')}>
            📝 Enter / Switch Patient Details
          </button>
          <button type="button" className="lob" style={{ flex: 1, minWidth: 220 }} onClick={handleResetDemo}>
            🚀 Reset to Demo Patient (Arjun Kumar)
          </button>
        </div>
      </div>
    </>
  );
}
