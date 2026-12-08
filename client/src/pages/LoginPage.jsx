import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiFetch } from '../utils/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export default function LoginPage() {
  const navigate = useNavigate();
  const { loginSuccess } = useAuth();
  const { showToast } = useToast();

  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [errMsg, setErrMsg] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleLogin(e) {
    e.preventDefault();
    setErrMsg('');
    setBusy(true);
    try {
      const data = await apiFetch('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ phone: phone.trim(), password })
      });
      loginSuccess(data);
      showToast(`👋 Welcome back, ${data.user.name.split(' ')[0]}!`);
      navigate('/sos');
    } catch {
      setErrMsg('Phone or password is incorrect');
    } finally {
      setBusy(false);
    }
  }

  async function handleDemoLogin() {
    setBusy(true);
    try {
      const data = await apiFetch('/api/auth/demo', { method: 'POST', body: '{}' });
      loginSuccess(data);
      showToast('🚀 Demo: Arjun Kumar (Heart Attack history, HIGH risk)');
      navigate('/sos');
    } catch (err) {
      showToast(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-page" style={{ minHeight: 'calc(100vh - 64px)' }}>
      <div className="auth-card auth-card-sm">
        <div className="auth-hdr">
          <button type="button" className="auth-back" onClick={() => navigate('/')} aria-label="Back">←</button>
          <div className="logo" style={{ justifyContent: 'center' }}>
            <span className="lx">✚</span><span className="lm">MEDI</span><span className="ls">SENSE</span>
          </div>
          <h2>Welcome Back</h2>
          <p>Log in to access your full health profile</p>
        </div>

        <form className="auth-body" onSubmit={handleLogin}>
          <div className="fi">
            <label htmlFor="li-phone">Mobile Number (India) *</label>
            <div className="ph-row">
              <span className="ph-pfx">🇮🇳 +91</span>
              <input
                id="li-phone"
                type="tel"
                value={phone}
                onChange={e => setPhone(e.target.value.replace(/\D/g, ''))}
                placeholder="98765 43210"
                maxLength={10}
                required
              />
            </div>
          </div>

          <div className="fi">
            <label htmlFor="li-pass">Password *</label>
            <input
              id="li-pass"
              type="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder="Your password"
              required
            />
            {errMsg && <div className="ferr">{errMsg}</div>}
          </div>

          <button type="submit" className="btn-p" style={{ marginTop: 6 }} disabled={busy}>
            {busy ? 'Logging in…' : 'Log In'}
          </button>

          <div className="divider"><span>or</span></div>

          <button type="button" className="btn-s" onClick={() => navigate('/signup')}>
            Create New Account
          </button>

          <div className="auth-sw" style={{ marginTop: 14 }}>
            <button type="button" onClick={handleDemoLogin}>🚀 Demo Login (High-Risk patient)</button>
          </div>
        </form>
      </div>
    </div>
  );
}
