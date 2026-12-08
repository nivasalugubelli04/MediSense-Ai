import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BLOOD_GROUPS, isValidIndianPhone } from '../utils/constants';
import { apiFetch } from '../utils/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export default function SignupPage() {
  const navigate = useNavigate();
  const { loginSuccess } = useAuth();
  const { showToast } = useToast();

  const [name, setName] = useState('');
  const [age, setAge] = useState('');
  const [gender, setGender] = useState('');
  const [bloodGroup, setBloodGroup] = useState('');
  const [phone, setPhone] = useState('');
  const [guardianName, setGuardianName] = useState('');
  const [guardianPhone, setGuardianPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPass, setConfirmPass] = useState('');

  const [phoneErr, setPhoneErr] = useState(false);
  const [gPhoneErr, setGPhoneErr] = useState(false);
  const [passErr, setPassErr] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    const pOk = isValidIndianPhone(phone);
    const gpOk = isValidIndianPhone(guardianPhone);
    const pwOk = password === confirmPass && password.length >= 6;

    setPhoneErr(!pOk);
    setGPhoneErr(!gpOk);
    setPassErr(!pwOk);

    if (!name.trim() || !age) {
      showToast('Please fill in name and age');
      return;
    }
    if (!bloodGroup) {
      showToast('Blood group is required for the donation network');
      return;
    }
    if (!guardianName.trim()) {
      showToast('Please enter guardian name');
      return;
    }
    if (!pOk || !gpOk || !pwOk) return;

    setSubmitting(true);
    try {
      const data = await apiFetch('/api/auth/signup', {
        method: 'POST',
        body: JSON.stringify({
          name: name.trim(),
          age: Number(age),
          gender,
          bloodGroup,
          phone: phone.trim(),
          guardian: { name: guardianName.trim(), phone: guardianPhone.trim() },
          password
        })
      });
      loginSuccess(data);
      showToast(`✅ Account created! Welcome, ${name.trim().split(' ')[0]}!`);
      navigate('/profile-setup');
    } catch (err) {
      if (err.message.includes('Account exists')) {
        showToast('Account exists. Please log in.');
        navigate('/login');
      } else {
        showToast(err.message);
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-hdr">
          <button type="button" className="auth-back" onClick={() => navigate('/')} aria-label="Back">←</button>
          <div className="logo" style={{ justifyContent: 'center' }}>
            <span className="lx">✚</span><span className="lm">MEDI</span><span className="ls">SENSE</span>
          </div>
          <h2>Create Account</h2>
          <p>Save your health profile &amp; enable all features</p>
        </div>

        <form className="auth-body" onSubmit={handleSubmit}>
          <div className="auth-sec">👤 Basic Info</div>
          <div className="fi">
            <label htmlFor="su-name">Full Name *</label>
            <input id="su-name" value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Arjun Kumar" maxLength={60} required />
          </div>

          <div className="grid-2">
            <div className="fi">
              <label htmlFor="su-age">Age *</label>
              <input id="su-age" type="number" value={age} onChange={e => setAge(e.target.value)} placeholder="Age" min={1} max={120} required />
            </div>
            <div className="fi">
              <label htmlFor="su-gender">Gender</label>
              <select id="su-gender" value={gender} onChange={e => setGender(e.target.value)}>
                <option value="">—</option>
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
            </div>
          </div>

          <div className="fi">
            <label htmlFor="su-blood">Blood Group *</label>
            <select id="su-blood" value={bloodGroup} onChange={e => setBloodGroup(e.target.value)} required>
              <option value="">Select</option>
              {BLOOD_GROUPS.map(bg => <option key={bg} value={bg}>{bg}</option>)}
            </select>
          </div>

          <div className="auth-sec">📱 Your Phone</div>
          <div className="fi">
            <label htmlFor="su-phone">Mobile Number (India) *</label>
            <div className="ph-row">
              <span className="ph-pfx">🇮🇳 +91</span>
              <input
                id="su-phone"
                type="tel"
                value={phone}
                onChange={e => setPhone(e.target.value.replace(/\D/g, ''))}
                placeholder="98765 43210"
                maxLength={10}
                required
              />
            </div>
            <div className="hint">10-digit Indian mobile number</div>
            {phoneErr && <div className="ferr">Enter a valid 10-digit number</div>}
          </div>

          <div className="auth-sec">🛡️ Guardian Contact</div>
          <div className="gc">
            <div className="gc-t">🛡️ Why we need this?</div>
            <div className="gc-d">
              On SOS, a WhatsApp/SMS alert is sent instantly to your guardian: &quot;Arjun is in emergency and is being taken to Apollo Hospital.&quot;
            </div>
            <div className="fi">
              <label htmlFor="su-gname">Guardian Name *</label>
              <input
                id="su-gname"
                value={guardianName}
                onChange={e => setGuardianName(e.target.value)}
                placeholder="e.g. Mother, Father, Spouse"
                maxLength={50}
                required
              />
            </div>
            <div className="fi" style={{ marginBottom: 0 }}>
              <label htmlFor="su-gphone">Guardian Mobile (India) *</label>
              <div className="ph-row">
                <span className="ph-pfx">🇮🇳 +91</span>
                <input
                  id="su-gphone"
                  type="tel"
                  value={guardianPhone}
                  onChange={e => setGuardianPhone(e.target.value.replace(/\D/g, ''))}
                  placeholder="98765 43210"
                  maxLength={10}
                  required
                />
              </div>
              <div className="hint">Alert is sent here on every emergency</div>
              {gPhoneErr && <div className="ferr">Enter a valid 10-digit number</div>}
            </div>
          </div>

          <div className="auth-sec">🔒 Password</div>
          <div className="fi">
            <label htmlFor="su-pass">Password *</label>
            <input id="su-pass" type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="Min 6 characters" required />
          </div>
          <div className="fi">
            <label htmlFor="su-cpass">Confirm Password *</label>
            <input id="su-cpass" type="password" value={confirmPass} onChange={e => setConfirmPass(e.target.value)} placeholder="Repeat password" required />
            {passErr && <div className="ferr">Passwords do not match</div>}
          </div>

          <div className="divider"><span>or</span></div>
          <button type="submit" className="btn-p" disabled={submitting}>
            {submitting ? 'Creating Account…' : 'Create Account & Continue →'}
          </button>
          <div className="auth-sw">
            Already have an account? <button type="button" onClick={() => navigate('/login')}>Log in</button>
          </div>
        </form>
      </div>
    </div>
  );
}
