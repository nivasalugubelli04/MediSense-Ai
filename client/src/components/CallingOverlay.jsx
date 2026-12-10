export default function CallingOverlay({ hospital, guardian, guardianAlert, medicalAlert, userName, onEndCall }) {
  if (!hospital) return null;

  const isLiveSmsSent = Boolean(
    guardianAlert?.sent &&
    ['twilio-whatsapp', 'twilio-sms'].includes(guardianAlert?.mode)
  );
  const isLocalLogged = Boolean(
    guardianAlert?.sent &&
    ['simulated', 'local-alert', 'console-log'].includes(guardianAlert?.mode)
  );

  return (
    <div className="cov" role="dialog" aria-modal="true" aria-label="Emergency Dispatch Confirmation">
      <div className="cring">📞</div>
      <div className="cttl">Confirm Emergency Call</div>
      <div className="cnm">{hospital.name}</div>
      <div className="cph">{hospital.phone}</div>

      <div className="chc">
        <div className="chc-ic">🏥</div>
        <div className="chc-nm">{hospital.name}</div>
        <div className="chc-ar">{hospital.area}{hospital.area === 'National' ? '' : ', Chennai'}</div>
        <div className="chc-ds">📏 {hospital.dist ? Number(hospital.dist).toFixed(1) : '—'} km away</div>
      </div>

      {guardian?.phone && (
        <div className="sms-ok">
          {isLiveSmsSent ? (
            <>
              <div className="sms-ok-t">✅ Guardian Alert Sent via {guardianAlert.mode}</div>
              <div className="sms-ok-b">
                Delivered to {guardian.name} (+91 {guardian.phone}) — &quot;{userName} is in emergency and is being taken to {hospital.name}.&quot;
              </div>
            </>
          ) : isLocalLogged ? (
            <>
              <div className="sms-ok-t">📝 Guardian Alert Logged Locally (Live SMS Disabled)</div>
              <div className="sms-ok-b">
                Twilio is not configured in backend .env, so no live SMS/WhatsApp was sent to {guardian.name} (+91 {guardian.phone}). Call them directly or dial 112 / 108.
              </div>
            </>
          ) : (
            <>
              <div className="sms-ok-t">⚠️ Guardian Not Contacted Automatically</div>
              <div className="sms-ok-b">
                Could not confirm automated alert to {guardian.name} (+91 {guardian.phone}). Please notify them directly.
              </div>
            </>
          )}
        </div>
      )}

      {medicalAlert && (
        <div className="cpa">
          <div className="cpa-t">🚨 MEDICAL ALERT SUMMARY FOR HOSPITAL</div>
          <div className="cpa-b">
            {medicalAlert.name}, {medicalAlert.age}yr, {medicalAlert.bloodGroup}
            {medicalAlert.conditions ? `\nConditions: ${medicalAlert.conditions}` : ''}
            {medicalAlert.emergencies ? `\nPast emergencies: ${medicalAlert.emergencies}` : ''}
            {medicalAlert.medications ? `\nMeds: ${medicalAlert.medications}` : ''}
            {medicalAlert.allergies ? `\n⚠️ Allergies: ${medicalAlert.allergies}` : ''}
            {`\nRisk: ${medicalAlert.riskLevel}`}
          </div>
        </div>
      )}

      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center' }}>
        <a
          href={`tel:${hospital.phone}`}
          className="end-btn"
          style={{ background: '#059669', color: '#fff', textDecoration: 'none' }}
        >
          📞 Confirm &amp; Dial {hospital.phone}
        </a>
        <button type="button" className="end-btn" onClick={onEndCall}>
          ✕ Cancel / Close
        </button>
      </div>
    </div>
  );
}
