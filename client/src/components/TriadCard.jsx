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

  const matches = mlPrediction?.differentialMatches || [];
  const safetyAlerts = mlPrediction?.safetyAlerts || [];
  const tests = mlPrediction?.recommendedTests || [];
  const citations = mlPrediction?.citations || [];
  const agentName = mlPrediction?.agentName;

  return (
    <div className="triad-wrap">
      <div className={`triad ${rc}`}>
        <div className="triad-t">{ri} Risk Assessment: {parsed.riskLine}</div>
        <div className="triad-b" style={{ whiteSpace: 'pre-line' }}>{parsed.riskDetail || 'Educational guidance based on reported symptoms.'}</div>
      </div>

      <div className="triad tTips">
        <div className="triad-t">💡 Supportive Care &amp; Precautions</div>
        <div className="triad-b">
          {parsed.tips.length > 0 ? (
            <ul>
              {parsed.tips.map((t, i) => <li key={i}>{t}</li>)}
            </ul>
          ) : (
            <span>Monitor symptoms and rest.</span>
          )}
        </div>
      </div>

      <div className={`triad ${uc}`}>
        <div className="triad-t">{ui} Medical Evaluation &amp; Urgency: {parsed.urgencyLine}</div>
        <div className="triad-b">{parsed.urgencyDetail}</div>
      </div>

      {matches.length > 0 && (
        <div className="triad tInfo">
          <div className="triad-t">🩺 Possible Conditions to Discuss With a Doctor (Not a Diagnosis)</div>
          <div className="diff-list">
            {matches.map((m) => (
              <div key={m.id || m.name} className="diff-item">
                <div className="diff-head">
                  <strong>{m.name}</strong>
                  {m.specialty && <span className="diff-pct">{m.specialty}</span>}
                </div>
                {m.matchedSymptoms?.length > 0 && (
                  <div className="diff-meta">Reported factors: {m.matchedSymptoms.slice(0, 4).join(', ')}</div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {tests.length > 0 && (
        <div className="triad tTips">
          <div className="triad-t">🔬 Tests a Physician May Consider</div>
          <div className="triad-b">{tests.join(' · ')}</div>
        </div>
      )}

      {safetyAlerts.length > 0 && (
        <div className="triad tH">
          <div className="triad-t">💊 Patient Safety &amp; Allergy Reminders</div>
          <div className="triad-b">
            <ul>
              {safetyAlerts.map((a, idx) => <li key={idx}>{a}</li>)}
            </ul>
          </div>
        </div>
      )}

      {citations.length > 0 && (
        <div className="triad tInfo">
          <div className="triad-t">📚 Verified Medical References</div>
          <div className="cite-list">
            {citations.map((c, idx) => (
              <div key={idx} className="cite-item">
                <span>[{idx + 1}] </span>
                {c.url ? (
                  <a href={c.url} target="_blank" rel="noopener noreferrer">{c.title}</a>
                ) : (
                  <strong>{c.title}</strong>
                )}
                <span className="cite-src"> — {c.source}{c.publishedDate ? ` (${c.publishedDate})` : ''}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {agentName && (
        <div>
          <span className="ml-pill">🤖 {agentName}</span>
        </div>
      )}
    </div>
  );
}
