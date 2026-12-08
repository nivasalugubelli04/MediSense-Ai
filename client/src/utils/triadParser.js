export function parseTriad(text = '') {
  const triStart = text.indexOf('---TRIAD START---');
  const triEnd = text.indexOf('---TRIAD END---');
  if (triStart === -1) return null;

  const block = triEnd > -1 ? text.slice(triStart + 17, triEnd) : text.slice(triStart + 17);
  const lines = block.trim().split('\n').map(l => l.trim()).filter(Boolean);
  let riskLine = '';
  let riskDetail = '';
  const tips = [];
  let urgencyLine = '';
  let urgencyDetail = '';
  let sec = '';

  for (const l of lines) {
    if (l.includes('RISK LEVEL:')) {
      riskLine = l.replace(/.*RISK LEVEL:/, '').trim();
      sec = 'risk';
      continue;
    }
    if (l.includes('HEALTH TIPS:')) {
      sec = 'tips';
      continue;
    }
    if (l.includes('URGENCY:')) {
      urgencyLine = l.replace(/.*URGENCY:/, '').trim();
      sec = 'urgency';
      continue;
    }
    if (sec === 'risk' && !l.startsWith('•')) riskDetail += l + ' ';
    if (sec === 'tips' && l.startsWith('•')) tips.push(l.slice(1).trim());
    if (sec === 'urgency' && !l.startsWith('⚡')) urgencyDetail += l + ' ';
  }

  return {
    preTxt: text.slice(0, triStart).trim(),
    postTxt: triEnd > -1 ? text.slice(triEnd + 15).trim() : '',
    riskLine,
    riskDetail: riskDetail.trim(),
    tips,
    urgencyLine,
    urgencyDetail: urgencyDetail.trim()
  };
}

export function detectUrgency(text = '') {
  const u = text.toUpperCase();
  if (
    u.includes('RISK LEVEL: HIGH') ||
    u.includes('RISK LEVEL: CRITICAL') ||
    u.includes('URGENCY: CRITICAL') ||
    u.includes('URGENCY: HIGH')
  ) {
    return 'H';
  }
  if (u.includes('RISK LEVEL: MEDIUM') || u.includes('URGENCY: MEDIUM')) return 'M';
  if (u.includes('RISK LEVEL: LOW') || u.includes('URGENCY: LOW')) return 'L';
  return null;
}
