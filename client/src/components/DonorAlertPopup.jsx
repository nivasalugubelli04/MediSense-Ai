import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { apiFetch } from '../utils/api';

export default function DonorAlertPopup() {
  const { donorAlert, setDonorAlert } = useAuth();
  const { showToast } = useToast();

  if (!donorAlert) return null;

  async function handleHelp() {
    try {
      await apiFetch('/api/blood/respond', {
        method: 'POST',
        body: JSON.stringify({ requestId: donorAlert.id, action: 'accept' })
      });
      showToast('🙌 Thank you! Please head to Apollo Hospital, Greams Road. The patient has been notified.');
      setDonorAlert(null);
    } catch (err) {
      showToast(err.message);
    }
  }

  async function handleDecline() {
    try {
      await apiFetch('/api/blood/respond', {
        method: 'POST',
        body: JSON.stringify({ requestId: donorAlert.id, action: 'decline' })
      });
    } catch {}
    showToast('Understood. Thank you for considering.');
    setDonorAlert(null);
  }

  return (
    <div className="donor-popup" role="alert">
      <div className="donor-cta-t">💬 Someone nearby needs {donorAlert.bloodGroup} blood!</div>
      <div className="donor-cta-s">
        A patient at {donorAlert.hospital || 'Apollo Hospital'} needs {donorAlert.bloodGroup} urgently. Can you help?
      </div>
      <div className="donor-cta-btns">
        <button type="button" className="dct-yes" onClick={handleHelp}>I&apos;ll Help 🩸</button>
        <button type="button" className="dct-no" onClick={handleDecline}>Can&apos;t Help</button>
      </div>
    </div>
  );
}

