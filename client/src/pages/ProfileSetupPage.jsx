import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { CONDITIONS, EMERGENCIES, calculateRiskClient } from '../utils/constants';
import { apiFetch } from '../utils/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export default function ProfileSetupPage() {
  const navigate = useNavigate();
  const { user, profile, setProfile } = useAuth();
  const { showToast } = useToast();

  const [conditions, setConditions] = useState([]);
  const [emergencies, setEmergencies] = useState([]);
  const [medications, setMedications] = useState([]);
  const [medInput, setMedInput] = useState('');
  const [allergies, setAllergies] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (profile) {
      setConditions(profile.conditions || []);
      setEmergencies(profile.emergencies || []);
      setMedications(profile.medications || []);
      setAllergies(profile.allergies || '');
    }
  }, [profile]);

  function toggleCondition(id) {
    setConditions(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]));
  }

  function toggleEmergency(id) {
    setEmergencies(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]));
  }

  function addMed() {
    const val = medInput.trim();
    if (!val) return;
    setMedications(prev => [...prev, val]);
    setMedInput('');
  }

  function removeMed(idx) {
    setMedications(prev => prev.filter((_, i) => i !== idx));
  }

  async function handleSave() {
    setSaving(true);
    try {
      const riskLevel = calculateRiskClient({ conditions, emergencies, age: user?.age || 0 });
      const data = await apiFetch('/api/profile', {
        method: 'PUT',
        body: JSON.stringify({
          conditions,
          emergencies,
          medications,
          allergies: allergies.trim(),
          riskLevel,
          donorOptIn: true
        })
      });
      setProfile(data.profile);
      showToast('✅ Health profile saved!');
      navigate('/profile');
    } catch (err) {
      showToast(err.message);
    } finally {
      setSaving(false);
    }
  }

  const previewRisk = calculateRiskClient({ conditions, emergencies, age: user?.age || 0 });

  return (
    <>
      <div className="page-hdr">
        <div className="page-hdr-inner">
          <div>
            <h1>Health Profile Setup</h1>
            <p>Computed Risk Level: <strong>{previewRisk}</strong></p>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="hdr-btn" onClick={() => navigate('/sos')}>🚨 SOS</button>
            <button type="button" className="hdr-btn" onClick={() => navigate('/chat')}>💬 Chat</button>
            <button type="button" className="hdr-btn" onClick={() => navigate('/profile')}>✕ Back to Profile</button>
          </div>
        </div>
      </div>

      <div className="container" style={{ maxWidth: 760 }}>
        <div className="card">
          <div className="ob-sec">
            <div className="ob-sl">🏥 Existing Conditions</div>
            <div className="cg">
              {CONDITIONS.map(c => (
                <button
                  key={c.id}
                  type="button"
                  className={`cc${conditions.includes(c.id) ? ' sel' : ''}`}
                  onClick={() => toggleCondition(c.id)}
                >
                  {c.l}
                </button>
              ))}
            </div>
          </div>

          <div className="ob-sec">
            <div className="ob-sl">🚨 Past Emergencies</div>
            <div className="cg">
              {EMERGENCIES.map(e => (
                <button
                  key={e.id}
                  type="button"
                  className={`cc${emergencies.includes(e.id) ? ' sel' : ''}`}
                  onClick={() => toggleEmergency(e.id)}
                >
                  {e.l}
                </button>
              ))}
            </div>
          </div>

          <div className="ob-sec">
            <div className="ob-sl">💊 Current Medications</div>
            <div style={{ marginBottom: 8 }}>
              {medications.map((m, i) => (
                <span key={i} className="mt">
                  💊 {m}
                  <button
                    type="button"
                    className="mtx"
                    style={{ background: 'none', border: 'none' }}
                    onClick={() => removeMed(i)}
                    aria-label={`Remove ${m}`}
                  >
                    ✕
                  </button>
                </span>
              ))}
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <input
                className="ci"
                value={medInput}
                onChange={e => setMedInput(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addMed(); } }}
                placeholder="e.g. Metformin 500mg"
              />
              <button
                type="button"
                onClick={addMed}
                style={{
                  padding: '0 16px',
                  background: 'var(--p)',
                  color: '#fff',
                  border: 'none',
                  borderRadius: 12,
                  fontWeight: 700,
                  cursor: 'pointer'
                }}
              >
                Add
              </button>
            </div>
          </div>

          <div className="ob-sec">
            <div className="ob-sl">⚠️ Allergies</div>
            <div className="fi" style={{ marginBottom: 0 }}>
              <input
                value={allergies}
                onChange={e => setAllergies(e.target.value)}
                placeholder="e.g. Penicillin, Aspirin"
              />
            </div>
          </div>

          <div className="ob-sec">
            <div className="ob-sl">🩸 Blood Donation</div>
            <div style={{
              background: 'var(--rp)',
              border: '1.5px solid #FECDD3',
              borderRadius: 12,
              padding: '12px 14px',
              fontSize: 12,
              color: '#9F1239',
              lineHeight: 1.6
            }}>
              By saving your profile you opt-in to receive blood donation requests from nearby patients with your matching blood group. You can always decline in the app.
            </div>
          </div>

          <button type="button" className="btn-p" onClick={handleSave} disabled={saving}>
            {saving ? 'Saving…' : 'Save Health Profile →'}
          </button>
        </div>
      </div>
    </>
  );
}
