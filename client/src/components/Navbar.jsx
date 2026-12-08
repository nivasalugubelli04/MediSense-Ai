import React, { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Navbar() {
  const { user, profile, logout } = useAuth();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  if (!user) return null;
  const risk = profile?.riskLevel || 'LOW';

  const handleLogout = () => {
    if (!window.confirm('Log out?')) return;
    logout();
    navigate('/');
  };

  return (
    <>
      <header className="top-nav">
        <div className="top-nav-inner">
          <NavLink to="/sos" className="logo" onClick={() => setMenuOpen(false)}>
            <div className="lx">✚</div>
            <span className="lm">MEDI</span>
            <span className="ls">SENSE</span>
            <span className="ldot" />
          </NavLink>

          <nav className="nav-links" aria-label="Main navigation">
            <NavLink to="/sos" end className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}>Home</NavLink>
            <NavLink to="/sos" className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}>SOS</NavLink>
            <NavLink to="/blood" className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}>Blood</NavLink>
            <NavLink to="/chat" className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}>Chat</NavLink>
            <NavLink to="/profile" className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}>Profile</NavLink>
            <button type="button" className="nav-link" onClick={handleLogout}>Logout</button>
          </nav>

          <div className="nav-right">
            <button
              type="button"
              className={`nav-risk-badge nav-risk-${risk}`}
              onClick={() => navigate('/profile')}
              title="View Health Profile"
            >
              {risk} RISK
            </button>
            <button
              type="button"
              className="hamburger-btn"
              aria-label="Toggle menu"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen(o => !o)}
            >
              {menuOpen ? '✕' : '☰'}
            </button>
          </div>
        </div>
      </header>

      <div className={`mobile-drawer${menuOpen ? ' open' : ''}`}>
        <NavLink to="/sos" className="nav-link" onClick={() => setMenuOpen(false)}>🏠 Home / SOS</NavLink>
        <NavLink to="/blood" className="nav-link" onClick={() => setMenuOpen(false)}>🩸 Blood Request</NavLink>
        <NavLink to="/chat" className="nav-link" onClick={() => setMenuOpen(false)}>💬 AI Chat</NavLink>
        <NavLink to="/profile" className="nav-link" onClick={() => setMenuOpen(false)}>👤 My Health Profile ({risk})</NavLink>
        <button type="button" className="nav-link" onClick={handleLogout}>🚪 Logout</button>
      </div>

      <nav className="bottom-tab-bar" aria-label="Mobile tab bar">
        <NavLink to="/sos" className={({ isActive }) => `btab${isActive ? ' active' : ''}`}>
          <span className="btab-ico">🏠</span><span>Home</span>
        </NavLink>
        <NavLink to="/sos" className={({ isActive }) => `btab${isActive ? ' active' : ''}`}>
          <span className="btab-ico">🚨</span><span>SOS</span>
        </NavLink>
        <NavLink to="/blood" className={({ isActive }) => `btab${isActive ? ' active' : ''}`}>
          <span className="btab-ico">🩸</span><span>Blood</span>
        </NavLink>
        <NavLink to="/chat" className={({ isActive }) => `btab${isActive ? ' active' : ''}`}>
          <span className="btab-ico">💬</span><span>Chat</span>
        </NavLink>
        <NavLink to="/profile" className={({ isActive }) => `btab${isActive ? ' active' : ''}`}>
          <span className="btab-ico">👤</span><span>Profile</span>
        </NavLink>
      </nav>
    </>
  );
}

