export default function TriadCard({ parsed, mlPrediction }) {
  if (!parsed) return null;

  const rl = (parsed.riskLine || '').toUpperCase();
  let rc = 'tInfo';
  let ri = '🟡';
  if (rl.includes('HIGH') || rl.includes('CRITICAL')) { rc = 'tH'; ri = '🔴'; }
  else if (rl.includes('MEDIUM')) { rc = 'tM'; ri = '🟠'; }
  else if (rl.includes('LOW')) { rc = 'tL'; ri = '🟢'; }

  const ul = (parsed.urgencyLine || '').toUpperCase();
  let uc = 'tInfo';
  let ui = 'ℹ️';
  if (ul.includes('CRITICAL')) { uc = 'tH'; ui = '🚨'; }
  else if (ul.includes('HIGH')) { uc = 'tM'; ui = '⚠️'; }
  else if (ul.includes('LOW')) { uc = 'tL'; ui = '✅'; }

  return (
    <div className="triad-wrap">
      <div className={`triad ${rc}`}>
        <div className="triad-t">{ri} Risk Level: {parsed.riskLine}</div>
        <div className="triad-b">{parsed.riskDetail || 'Based on symptoms.'}</div>
      </div>

      <div className="triad tTips">
        <div className="triad-t">💡 Health Tips</div>
        <div className="triad-b">
          {parsed.tips.length > 0 ? (
            <ul>
              {parsed.tips.map((t, i) => <li key={i}>{t}</li>)}
            </ul>
          ) : (
            <span>Monitor and rest.</span>
          )}
        </div>
      </div>

      <div className={`triad ${uc}`}>
        <div className="triad-t">{ui} Urgency: {parsed.urgencyLine}</div>
        <div className="triad-b">{parsed.urgencyDetail}</div>
      </div>

      {mlPrediction && (
        <div>
          <span className="ml-pill">
            🤖 ML Triage: {mlPrediction.category?.replace('_', ' ')} ({mlPrediction.categoryConfidence}% conf · {mlPrediction.riskProbability}% risk)
          </span>
        </div>
      )}
    </div>
  );
}

