import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { apiFetch } from '../utils/api';

export default function LandingPage() {
  const navigate = useNavigate();
  const { user, loginSuccess } = useAuth();
  const { showToast } = useToast();

  async function handleDemoReset() {
    try {
      const data = await apiFetch('/api/auth/demo', { method: 'POST', body: '{}' });
      loginSuccess(data);
      showToast('🚀 Demo: Arjun Kumar (Heart Attack history, HIGH risk)');
      navigate('/sos');
    } catch (err) {
      showToast(err.message);
    }
  }

  return (
    <div className="landing-bg" style={{ minHeight: 'calc(100vh - 64px)' }}>
      <div className="landing-wrap">
        <div>
          <div className="lp-ey">
            SDG 3 HACKATHON · CHENNAI <span>✦ v3 — Full Features</span>
          </div>
          <h1 className="lp-h1">
            MEDI<em>SENSE</em><br />AI
          </h1>
          <div className="lp-tag">YOUR AI HEALTH GUARDIAN</div>
          <p className="lp-p">
            Complete emergency health platform. One tap calls the nearest hospital, alerts your guardian, matches blood donors, analyses symptom photos and understands your voice — all powered by Claude AI.
          </p>

          <div className="lp-feats">
            <div className="lp-f" style={{ cursor: 'pointer' }} onClick={() => navigate('/profile')}>
              <span className="lp-f-ico">🧠</span>
              <div><strong>Persistent Patient Memory</strong> — past emergencies, conditions &amp; medications inform every AI response forever</div>
            </div>
            <div className="lp-f" style={{ cursor: 'pointer' }} onClick={() => navigate('/blood')}>
              <span className="lp-f-ico">🩸</span>
              <div><strong>Blood Donation Network</strong> — &quot;I need blood&quot; broadcasts to matching blood-group users; donors click &quot;I&apos;ll help&quot; to confirm</div>
            </div>
            <div className="lp-f" style={{ cursor: 'pointer' }} onClick={() => navigate('/chat')}>
              <span className="lp-f-ico">📸</span>
              <div><strong>Image Symptom Analysis</strong> — upload a photo of a wound, rash or injury; Claude describes findings and first-aid steps</div>
            </div>
            <div className="lp-f" style={{ cursor: 'pointer' }} onClick={() => navigate('/chat')}>
              <span className="lp-f-ico">🎙️</span>
              <div><strong>Voice Input</strong> — speak your symptoms in multiple Indian languages; Web Speech API transcribes and sends automatically</div>
            </div>
            <div className="lp-f" style={{ cursor: 'pointer' }} onClick={() => navigate('/sos')}>
              <span className="lp-f-ico">🚨</span>
              <div><strong>SOS + Guardian SMS</strong> — GPS → nearest hospital call + WhatsApp alert with full patient history to guardian</div>
            </div>
            <div className="lp-f" style={{ cursor: 'pointer' }} onClick={() => navigate('/profile-setup')}>
              <span className="lp-f-ico">🔐</span>
              <div><strong>Instant Health Profile</strong> — customize your medical history, allergies, conditions &amp; guardian contact</div>
            </div>
          </div>

          <div className="lp-chips">
            <span className="lp-chip">React</span>
            <span className="lp-chip">Node.js</span>
            <span className="lp-chip lp-new">Claude Sonnet 4</span>
            <span className="lp-chip lp-red">Blood Network</span>
            <span className="lp-chip lp-new">Image Analysis</span>
            <span className="lp-chip lp-new">Voice Input</span>
            <span className="lp-chip">Guardian SMS</span>
            <span className="lp-chip">MongoDB</span>
          </div>
        </div>

        <div className="get-started-card">
          <div className="sp-x">✚</div>
          <div className="sp-m">MEDI</div>
          <div className="sp-s">SENSE</div>
          <div className="lp-tag" style={{ marginBottom: 4 }}>
            {user ? `ACTIVE: ${user.name.toUpperCase()} (${user.bloodGroup})` : 'YOUR AI HEALTH GUARDIAN'}
          </div>
          <p className="sp-desc">
            Emergency triage by Claude AI. SOS calls the nearest hospital, alerts your family, finds blood donors — all in seconds.
          </p>

          <div className="sp-btns">
            <button type="button" className="sp-login" onClick={() => navigate('/sos')}>
              🚨 Open SOS Emergency
            </button>
            <button type="button" className="sp-signup" onClick={() => navigate('/chat')}>
              💬 Open AI Triage Chat
            </button>
            <button type="button" className="sp-signup" onClick={() => navigate('/blood')}>
              🩸 Open Blood Network
            </button>
            <button type="button" className="sp-signup" onClick={() => navigate('/profile')}>
              👤 View Health Profile
            </button>
            <button type="button" className="sp-dem" onClick={() => navigate('/signup')}>
              📝 Enter New Patient Details →
            </button>
            <button type="button" className="sp-dem" onClick={() => navigate('/login')}>
              🔐 Account Login
            </button>
            <button type="button" className="sp-dem" onClick={handleDemoReset}>
              🚀 Load Demo Patient (Arjun Kumar)
            </button>
          </div>

          <div className="sp-sdg">
            🌍 <strong>SDG Goal 3</strong> · Good Health &amp; Well-Being · Chennai 2025
          </div>
        </div>
      </div>
    </div>
  );
}
