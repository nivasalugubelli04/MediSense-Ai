const CONDITION_NAMES = {
  heart: 'Heart Disease',
  diabetes: 'Diabetes',
  bp: 'Hypertension',
  asthma: 'Asthma',
  kidney: 'Kidney Disease',
  stroke: 'Stroke History',
  copd: 'COPD',
  thyroid: 'Thyroid',
  cancer: 'Cancer',
  epilepsy: 'Epilepsy',
  anemia: 'Anemia'
};

async function sendTwilioMessage({ to, body, useWhatsApp }) {
  const sid = process.env.TWILIO_ACCOUNT_SID;
  const token = process.env.TWILIO_AUTH_TOKEN;
  const fromWa = process.env.TWILIO_WHATSAPP_FROM;
  const fromSms = process.env.TWILIO_SMS_FROM;

  if (!sid || !token) return false;
  const from = useWhatsApp ? fromWa : fromSms;
  if (!from) return false;

  const authHeader = 'Basic ' + Buffer.from(`${sid}:${token}`).toString('base64');
  const params = new URLSearchParams();
  params.append('To', useWhatsApp ? `whatsapp:${to}` : to);
  params.append('From', from);
  params.append('Body', body);

  const resp = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
    method: 'POST',
    headers: {
      Authorization: authHeader,
      'Content-Type': 'application/x-www-form-urlencoded'
    },
    body: params.toString()
  });

  return resp.ok;
}

async function sendGuardianEmergencyAlert({ user, profile, hospital }) {
  if (!user?.guardian?.phone) {
    return { sent: false, mode: 'none', text: '' };
  }

  const rawPhone = String(user.guardian.phone).replace(/\D/g, '');
  const e164 = rawPhone.startsWith('91') ? `+${rawPhone}` : `+91${rawPhone}`;
  const condList = (profile?.conditions || []).map(id => CONDITION_NAMES[id] || id).join(', ');

  const text =
    `🚨 EMERGENCY ALERT — Medi-Sense AI\n\n` +
    `${user.name} is in emergency and is being taken to:\n` +
    `🏥 ${hospital.name}, ${hospital.area}, Chennai\n` +
    `📞 ${hospital.phone}\n` +
    (condList ? `\n⚠️ Known conditions: ${condList}\n` : '\n') +
    `Please go to ${hospital.name} immediately or call the hospital.\n\n` +
    `— Medi-Sense AI Auto-Alert`;

  // Try WhatsApp first, then SMS fallback
  try {
    if (await sendTwilioMessage({ to: e164, body: text, useWhatsApp: true })) {
      return { sent: true, mode: 'twilio-whatsapp', to: e164, text };
    }
    if (await sendTwilioMessage({ to: e164, body: text, useWhatsApp: false })) {
      return { sent: true, mode: 'twilio-sms', to: e164, text };
    }
  } catch (err) {
    console.warn('[Twilio] Dispatch failed, falling back to console log:', err.message);
  }

  console.log(`[GUARDIAN ALERT] To: ${e164}\n${text}`);
  return { sent: true, mode: 'console-log', to: e164, text };
}

async function sendDonorSmsOptional({ donorPhone, requesterName, bloodGroup, hospitalName }) {
  const raw = String(donorPhone).replace(/\D/g, '');
  const e164 = raw.startsWith('91') ? `+${raw}` : `+91${raw}`;
  const body = `🩸 URGENT BLOOD REQUEST — Medi-Sense AI\n${requesterName} urgently needs ${bloodGroup} blood at ${hospitalName}. Open Medi-Sense AI and tap "I'll Help" if you can donate.`;
  try {
    if (await sendTwilioMessage({ to: e164, body, useWhatsApp: true })) return 'twilio-whatsapp';
    if (await sendTwilioMessage({ to: e164, body, useWhatsApp: false })) return 'twilio-sms';
  } catch {}
  return 'socket-push';
}

module.exports = { sendGuardianEmergencyAlert, sendDonorSmsOptional };
