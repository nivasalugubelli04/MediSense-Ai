import { useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Navbar() {
  const { user, profile } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  const riskLevel = profile?.riskLevel || 'LOW';
  const isSosActive = location.pathname === '/' || location.pathname === '/sos';

  return (
    <>
      <header className="top-nav">
        <div className="top-nav-inner">
          <NavLink to="/" className="logo" aria-label="Medi-Sense AI Main Interface" onClick={() => setMenuOpen(false)}>
            <span className="lx">✚</span>
            <span className="lm">MEDI</span>
            <span className="ls">SENSE</span>
            <span className="ldot" />
          </NavLink>

          <nav className="nav-links" aria-label="Primary Navigation">
            <NavLink to="/home" className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}>Home</NavLink>
            <NavLink to="/sos" className={() => `nav-link${isSosActive ? ' active' : ''}`}>🚨 SOS</NavLink>
            <NavLink to="/blood" className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}>🩸 Blood</NavLink>
            <NavLink to="/chat" className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}>💬 Chat</NavLink>
            <NavLink to="/profile" className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}>👤 Profile</NavLink>
            <NavLink to="/signup" className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}>📝 Patient Form</NavLink>
          </nav>

          <div className="nav-right">
            {user && (
              <button
                type="button"
                className={`nav-risk-badge nav-risk-${riskLevel}`}
                onClick={() => navigate('/profile')}
                title="View Health Profile"
              >
                {riskLevel} RISK
              </button>
            )}
            <button
              type="button"
              className="hamburger-btn"
              onClick={() => setMenuOpen(o => !o)}
              aria-label="Toggle navigation menu"
              aria-expanded={menuOpen}
            >
              {menuOpen ? '✕' : '☰'}
            </button>
          </div>
        </div>
      </header>

      <div className={`mobile-drawer${menuOpen ? ' open' : ''}`}>
        <NavLink to="/home" className="nav-link" onClick={() => setMenuOpen(false)}>🏠 Home Overview</NavLink>
        <NavLink to="/sos" className="nav-link" onClick={() => setMenuOpen(false)}>🚨 SOS Emergency</NavLink>
        <NavLink to="/blood" className="nav-link" onClick={() => setMenuOpen(false)}>🩸 Blood Network</NavLink>
        <NavLink to="/chat" className="nav-link" onClick={() => setMenuOpen(false)}>💬 AI Triage Chat</NavLink>
        <NavLink to="/profile" className="nav-link" onClick={() => setMenuOpen(false)}>👤 Health Profile ({riskLevel})</NavLink>
        <NavLink to="/profile-setup" className="nav-link" onClick={() => setMenuOpen(false)}>🩺 Edit Conditions &amp; Meds</NavLink>
        <NavLink to="/signup" className="nav-link" onClick={() => setMenuOpen(false)}>📝 Switch / Enter Patient Details</NavLink>
      </div>

      <nav className="bottom-tab-bar" aria-label="Mobile Bottom Navigation">
        <NavLink to="/home" className={({ isActive }) => `btab${isActive ? ' active' : ''}`}>
          <span className="btab-ico">🏠</span>
          <span>Home</span>
        </NavLink>
        <NavLink to="/sos" className={() => `btab${isSosActive ? ' active' : ''}`}>
          <span className="btab-ico">🚨</span>
          <span>SOS</span>
        </NavLink>
        <NavLink to="/blood" className={({ isActive }) => `btab${isActive ? ' active' : ''}`}>
          <span className="btab-ico">🩸</span>
          <span>Blood</span>
        </NavLink>
        <NavLink to="/chat" className={({ isActive }) => `btab${isActive ? ' active' : ''}`}>
          <span className="btab-ico">💬</span>
          <span>Chat</span>
        </NavLink>
        <NavLink to="/profile" className={({ isActive }) => `btab${isActive ? ' active' : ''}`}>
          <span className="btab-ico">👤</span>
          <span>Profile</span>
        </NavLink>
      </nav>
    </>
  );
}
