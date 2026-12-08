export default function CallingOverlay({ hospital, guardian, medicalAlert, userName, onEndCall }) {
  if (!hospital) return null;

  return (
    <div className="cov" role="dialog" aria-modal="true" aria-label="Connecting to Hospital">
      <div className="cring">📞</div>
      <div className="cttl">Connecting to Hospital…</div>
      <div className="cnm">{hospital.name}</div>
      <div className="cph">{hospital.phone}</div>

      <div className="chc">
        <div className="chc-ic">🏥</div>
        <div className="chc-nm">{hospital.name}</div>
        <div className="chc-ar">{hospital.area}{hospital.area === 'National' ? '' : ', Chennai'}</div>
        <div className="chc-ds">📏 {hospital.dist ? Number(hospital.dist).toFixed(1) : '—'} km away (nearest)</div>
      </div>

      {guardian?.phone && (
        <div className="sms-ok">
          <div className="sms-ok-t">✅ Guardian Notified via WhatsApp/SMS</div>
          <div className="sms-ok-b">
            Sent to {guardian.name} (+91 {guardian.phone}) — &quot;{userName} is in emergency and is being taken to {hospital.name}.&quot;
          </div>
        </div>
      )}

      {medicalAlert && (
        <div className="cpa">
          <div className="cpa-t">🚨 MEDICAL ALERT FOR HOSPITAL</div>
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

      <button type="button" className="end-btn" onClick={onEndCall}>
        ✕ End Call
      </button>
    </div>
  );
}

