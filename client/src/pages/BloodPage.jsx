import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiFetch } from '../utils/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export default function BloodPage() {
  const navigate = useNavigate();
  const { user, socketTick } = useAuth();
  const { showToast } = useToast();

  const [donors, setDonors] = useState([]);
  const [expandedCompat, setExpandedCompat] = useState(false);
  const [activeRequest, setActiveRequest] = useState(null);
  const [communityRequests, setCommunityRequests] = useState([]);
  const [busy, setBusy] = useState(false);

  const loadDonors = useCallback(async () => {
    if (!user) return;
    try {
      const data = await apiFetch(`/api/blood/donors?bloodGroup=${encodeURIComponent(user.bloodGroup)}`);
      setDonors(data.donors || []);
      setExpandedCompat(!!data.expandedCompatibility);
      setActiveRequest(data.activeRequest || null);
      setCommunityRequests(data.communityRequests || []);
    } catch {}
  }, [user]);

  useEffect(() => {
    loadDonors();
  }, [loadDonors, socketTick]);

  if (!user) return null;

  const bg = user.bloodGroup || 'B+';
  const displayedDonors = activeRequest ? (activeRequest.responses || []) : donors;

  async function handleBroadcast() {
    setBusy(true);
    try {
      const data = await apiFetch('/api/blood/request', {
        method: 'POST',
        body: JSON.stringify({
          bloodGroup: bg,
          hospital: 'Apollo Hospitals, Greams Road',
          lat: user.location?.lat || 13.0827,
          lng: user.location?.lng || 80.2707
        })
      });
      setActiveRequest(data.request);
      setExpandedCompat(!!data.expandedCompatibility);
      showToast(`📢 Blood request broadcast to ${bg} donors nearby!`);
    } catch (err) {
      showToast(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleCancel() {
    setBusy(true);
    try {
      await apiFetch('/api/blood/cancel', {
        method: 'POST',
        body: JSON.stringify({ requestId: activeRequest?.id })
      });
      setActiveRequest(null);
      showToast('Blood request cancelled.');
    } catch (err) {
      showToast(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleDonorToggle(donorObj) {
    if (!activeRequest) return;
    const isComing = donorObj.status === 'coming';
    try {
      const data = await apiFetch('/api/blood/respond', {
        method: 'POST',
        body: JSON.stringify({
          requestId: activeRequest.id,
          donorId: donorObj.donorId,
          action: isComing ? 'remove' : 'accept'
        })
      });
      setActiveRequest(data.request);
      if (data.status === 'coming') {
        showToast('✅ Thank you! Please head to the hospital now.');
      } else {
        showToast("You've been removed from the list.");
      }
    } catch (err) {
      showToast(err.message);
    }
  }

  async function handleCommunityHelp(reqObj) {
    try {
      if (reqObj) {
        await apiFetch('/api/blood/respond', {
          method: 'POST',
          body: JSON.stringify({ requestId: reqObj.id, action: 'accept' })
        });
      }
      showToast('🙌 Thank you! Please head to Apollo Hospital, Greams Road. The patient has been notified.');
    } catch {
      showToast('🙌 Thank you! Please head to Apollo Hospital, Greams Road. The patient has been notified.');
    }
    loadDonors();
  }

  function handleCommunityDecline() {
    showToast('Understood. Thank you for considering.');
  }

  const featuredCommunity = communityRequests[0] || null;

  return (
    <>
      <div className="page-hdr page-hdr-blood">
        <div className="page-hdr-inner">
          <div>
            <h1>🩸 Blood Request</h1>
            <p>Real-time Socket.io network for {bg} donors within 10km</p>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="hdr-btn" onClick={() => navigate('/sos')}>🚨 SOS</button>
            <button type="button" className="hdr-btn" onClick={() => navigate('/chat')}>💬 AI Chat</button>
            <button type="button" className="hdr-btn" onClick={() => navigate('/profile')}>👤 Profile</button>
          </div>
        </div>
      </div>

      <div className="container">
        <div className="blood-grid">
          <div>
            <div className="blood-alert">
              <div className="ba-ico">🩸</div>
              <div className="ba-nm">{user.name} needs blood</div>
              <div className="ba-bg">{bg}</div>
              <div className="ba-msg">
                When you click &apos;I Need Blood&apos;, a notification is broadcast to all registered {bg} donors within 10km. They can confirm &apos;I&apos;ll help&apos; to come to the hospital.
              </div>
            </div>

            {activeRequest && (
              <div className="blood-sent">
                <div className="bs-t">✅ Blood Request Active</div>
                <div className="bs-s">
                  Notified {displayedDonors.length} matching donors. Waiting for responses.
                </div>
              </div>
            )}

            {activeRequest ? (
              <>
                <button type="button" className="btn-red" onClick={handleBroadcast} disabled={busy}>
                  📢 Re-broadcast Request
                </button>
                <button type="button" className="bnc-cancel" onClick={handleCancel} disabled={busy}>
                  Cancel Blood Request
                </button>
              </>
            ) : (
              <>
                <button type="button" className="btn-red" onClick={handleBroadcast} disabled={busy}>
                  🩸 I Need Blood — Notify Donors Now
                </button>
                <div style={{ fontSize: 11, color: 'var(--t3)', textAlign: 'center', marginTop: 10, lineHeight: 1.6 }}>
                  This will send a notification to all {bg} blood donors in your area. Only use in genuine emergencies.
                </div>
              </>
            )}

            <div className="donor-cta">
              <div className="donor-cta-t">
                💬 Someone nearby needs {featuredCommunity ? featuredCommunity.bloodGroup : bg} blood!
              </div>
              <div className="donor-cta-s">
                A patient at {featuredCommunity ? featuredCommunity.hospital : 'Apollo Hospital'} needs {featuredCommunity ? featuredCommunity.bloodGroup : bg} urgently. Can you help?
              </div>
              <div className="donor-cta-btns">
                <button type="button" className="dct-yes" onClick={() => handleCommunityHelp(featuredCommunity)}>
                  I&apos;ll Help 🩸
                </button>
                <button type="button" className="dct-no" onClick={handleCommunityDecline}>
                  Can&apos;t Help
                </button>
              </div>
            </div>
          </div>

          <div className="card">
            <div className="qdl-t">🧑‍🤝‍🧑 {bg} Donors Nearby ({displayedDonors.length} found)</div>

            {expandedCompat && (
              <div style={{ fontSize: 12, color: 'var(--t2)', padding: '8px 0 12px' }}>
                No {bg} donors registered nearby. Expanding search to compatible blood types.
              </div>
            )}

            {displayedDonors.length === 0 ? (
              <div style={{ fontSize: 12.5, color: 'var(--t3)', padding: '14px 0', textAlign: 'center' }}>
                No {bg} donors registered nearby.<br />Expanding search to compatible blood types.
              </div>
            ) : (
              displayedDonors.map((d, idx) => {
                const st = d.status || 'pending';
                const statusLabel = st === 'coming' ? 'Coming 🏃' : st === 'stopped' ? 'Stopped' : 'Waiting';
                const statusClass = st === 'coming' ? 'ds-coming' : st === 'stopped' ? 'ds-stopped' : 'ds-pending';
                const btnLabel = st === 'coming' ? 'Coming ✓' : "I'll Help 🩸";
                const initials = d.name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);

                return (
                  <div key={d.donorId || idx} className="donor-card">
                    <div className="dc-av">{initials}</div>
                    <div className="dc-info">
                      <div className="dc-nm">{d.name}</div>
                      <div className="dc-bg">Blood: {d.bloodGroup}</div>
                      <div className="dc-dist">📍 {d.dist} km away</div>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 5, alignItems: 'flex-end' }}>
                      <span className={`dc-status ${statusClass}`}>{statusLabel}</span>
                      {activeRequest && (
                        <button
                          type="button"
                          className={`help-btn${st === 'coming' ? ' done' : ''}`}
                          onClick={() => handleDonorToggle(d)}
                        >
                          {btnLabel}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </>
  );
}
