import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { CONDITIONS, HOSPITALS_FALLBACK } from '../utils/constants';
import { findNearestHospitalLocal } from '../utils/geo';
import { apiFetch } from '../utils/api';
import { useAuth } from '../context/AuthContext';
import { useGeolocation } from '../hooks/useGeolocation';
import CallingOverlay from '../components/CallingOverlay';

export default function SosPage() {
  const navigate = useNavigate();
  const { user, profile } = useAuth();
  const { detectLocation } = useGeolocation();

  const [sosPhase, setSosPhase] = useState('idle'); // idle | locating | calling
  const [hint, setHint] = useState('Tap to call nearest Chennai hospital');
  const [hospitals, setHospitals] = useState(HOSPITALS_FALLBACK);
  const [callOverlay, setCallOverlay] = useState(null);

  useEffect(() => {
    apiFetch('/api/hospitals')
      .then(data => {
        if (data.hospitals?.length) setHospitals(data.hospitals);
      })
      .catch(() => {});
  }, []);

  if (!user) return null;

  const risk = profile?.riskLevel || 'LOW';
  const initials = user.name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);
  const highConds = profile
    ? CONDITIONS.filter(c => (profile.conditions || []).includes(c.id)).map(c => c.l).slice(0, 3).join(', ')
    : '';

  async function handleSOS() {
    if (sosPhase !== 'idle') return;
    setSosPhase('locating');
    setHint('📡 Detecting GPS location…');

    const coords = await detectLocation((msg) => setHint(msg));
    setSosPhase('calling');

    let nearest = findNearestHospitalLocal(coords.lat, coords.lng, hospitals);
    setHint(`📍 Nearest: ${nearest.name} (${nearest.dist.toFixed(1)} km)`);

    try {
      const data = await apiFetch('/api/sos', {
        method: 'POST',
        body: JSON.stringify({ lat: coords.lat, lng: coords.lng })
      });
      if (data.hospital) nearest = data.hospital;
      setTimeout(() => {
        setCallOverlay({
          hospital: nearest,
          guardianAlert: data.guardianAlert || null,
          medicalAlert: data.medicalAlert
        });
      }, 350);
    } catch {
      setTimeout(() => {
        setCallOverlay({
          hospital: nearest,
          guardianAlert: null,
          medicalAlert: null
        });
      }, 350);
    }
  }

  async function simCall(phone, name, area, dist) {
    const h = { name, area, phone, dist };
    try {
      const data = await apiFetch('/api/sos', {
        method: 'POST',
        body: JSON.stringify({ lat: 13.0827, lng: 80.2707, hospital: h })
      });
      setCallOverlay({ hospital: h, guardianAlert: data.guardianAlert || null, medicalAlert: data.medicalAlert });
    } catch {
      setCallOverlay({ hospital: h, guardianAlert: null, medicalAlert: null });
    }
  }

  function endCall() {
    setCallOverlay(null);
    setSosPhase('idle');
    setHint('Tap to call nearest Chennai hospital');
  }

  return (
    <div className="container">
      {callOverlay && (
        <CallingOverlay
          hospital={callOverlay.hospital}
          guardian={user.guardian}
          guardianAlert={callOverlay.guardianAlert}
          medicalAlert={callOverlay.medicalAlert}
          userName={user.name}
          onEndCall={endCall}
        />
      )}

      <div className="sos-grid">
        <div className="sos-hero-box">
          <div className="sos-grad">
            <button type="button" className="upill" onClick={() => navigate('/profile')}>
              <span className="up-av">{initials}</span>
              <span>
                <div className="up-nm">{user.name}</div>
                <div className="up-rk">Risk: {risk} · {user.bloodGroup} · Age {user.age}</div>
              </span>
            </button>

            {user.guardian && (
              <div className="ga-pill">
                <span style={{ fontSize: 16 }}>🛡️</span>
                <span className="ga-txt">🛡️ {user.guardian.name} (+91 {user.guardian.phone}) — SMS on SOS</span>
              </div>
            )}

            {risk === 'HIGH' && (
              <div className="rb">
                <div className="rb-t">⚠️ HIGH RISK: {highConds || 'Medical History Flagged'}</div>
              </div>
            )}

            <h1 className="sos-hd">Emergency?</h1>
            <p className="sos-sd">Help is 1 tap away 🏥</p>

            <div className="sos-wr">
              <div className="sos-gw" />
              <button
                type="button"
                className="sos-btn"
                onClick={handleSOS}
                disabled={sosPhase !== 'idle'}
                aria-label="Trigger SOS Emergency Call"
              >
                {sosPhase === 'locating' ? (
                  <>
                    <span style={{ fontSize: 28 }}>📡</span>
                    <span className="sos-lb" style={{ fontSize: 15 }}>Locating…</span>
                  </>
                ) : sosPhase === 'calling' ? (
                  <>
                    <span style={{ fontSize: 28 }}>📞</span>
                    <span className="sos-lb" style={{ fontSize: 15 }}>Calling…</span>
                  </>
                ) : (
                  <>
                    <span className="sos-ic">🚨</span>
                    <span className="sos-lb">SOS</span>
                  </>
                )}
              </button>
            </div>

            <div className="sos-hint">{hint}</div>
          </div>
        </div>

        <div className="sos-right">
          <button type="button" className="blood-need-btn" onClick={() => navigate('/blood')}>
            <span className="bnb-ico">🩸</span>
            <div>
              <div className="bnb-txt">I Need Blood</div>
              <div className="bnb-sub">Broadcast to {user.bloodGroup} donors nearby</div>
            </div>
          </button>

          <div className="card">
            <div className="qdl-t">⚡ Quick Dial</div>
            <div className="qdl-r">
              <button type="button" className="qb qbr" onClick={() => simCall('112', 'National Emergency 112', 'National', 0)}>
                <div className="qb-n">112</div>
                <div className="qb-l">🆘 India ER</div>
              </button>
              <button type="button" className="qb qbr" onClick={() => simCall('108', 'Ambulance 108', 'National', 0)}>
                <div className="qb-n">108</div>
                <div className="qb-l">🚑 Ambulance</div>
              </button>
              <button type="button" className="qb qbb" onClick={() => simCall('100', 'Police 100', 'National', 0)}>
                <div className="qb-n">100</div>
                <div className="qb-l">🚔 Police</div>
              </button>
              <button type="button" className="qb qbw" onClick={() => simCall('101', 'Fire 101', 'National', 0)}>
                <div className="qb-n">101</div>
                <div className="qb-l">🚒 Fire</div>
              </button>
            </div>
          </div>

          <div className="card">
            <div className="qdl-t">🏥 Nearest Chennai Hospitals</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {hospitals.slice(0, 3).map((h, i) => (
                <div key={i} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12.5 }}>
                  <div>
                    <div style={{ fontWeight: 800 }}>{h.name}</div>
                    <div style={{ fontSize: 11, color: 'var(--t2)' }}>{h.area}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => simCall(h.phone, h.name, h.area, h.dist || 0)}
                    style={{
                      padding: '6px 12px',
                      borderRadius: 9999,
                      border: 'none',
                      background: 'var(--pp)',
                      color: 'var(--pd)',
                      fontWeight: 800,
                      fontSize: 11.5,
                      cursor: 'pointer'
                    }}
                  >
                    📞 Call
                  </button>
                </div>
              ))}
            </div>
          </div>

          <button type="button" className="nem" onClick={() => navigate('/chat')}>
            Not urgent? &nbsp; Chat with Medi-Sense AI →
          </button>

          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="btn-s" style={{ padding: '9px 10px', fontSize: 12 }} onClick={() => navigate('/profile-setup')}>
              🩺 Edit Medical Info
            </button>
            <button type="button" className="btn-s" style={{ padding: '9px 10px', fontSize: 12 }} onClick={() => navigate('/signup')}>
              📝 Switch Patient
            </button>
          </div>

          <div className="sos-dc">
            ⚕️ Not a replacement for professional care. Life-threatening? Always call 108.
          </div>
        </div>
      </div>
    </div>
  );
}
