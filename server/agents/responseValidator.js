const { getSignificantTokens, inferFocusDomains } = require('../rag/vectorStore');

function isDocRelevantToQuery(doc, nlu, intent) {
  if (!doc || !doc.title) return false;
  if (intent === 'non_medical_question') return false;
  if (intent === 'emergency_symptoms') return true;
  if (intent === 'medicine_information' && /openFDA|RxNorm/i.test(String(doc.source || ''))) {
    return true;
  }

  const queryText = nlu?.focusedSearchQuery || nlu?.currentText || '';
  const querySig = new Set(getSignificantTokens(queryText));
  const queryDomains = inferFocusDomains(`${nlu?.combinedText || ''} ${nlu?.bodyLocation || ''} ${queryText}`);

  const docText = `${doc.title || ''} ${(doc.keywords || []).join(' ')} ${(doc.anatomicalRegions || []).join(' ')} ${doc.content || ''}`;
  const docSig = new Set(getSignificantTokens(docText));
  const docDomains = inferFocusDomains(`${doc.title || ''} ${(doc.keywords || []).join(' ')} ${(doc.anatomicalRegions || []).join(' ')}`);

  // If focal organ/anatomical domain conflicts completely, reject unrelated reference
  if (queryDomains.size > 0 && docDomains.size > 0) {
    let shared = false;
    for (const d of queryDomains) {
      if (docDomains.has(d)) {
        shared = true;
        break;
      }
    }
    if (!shared) {
      if (queryDomains.has('musculoskeletal') && (docDomains.has('gastrointestinal') || docDomains.has('urology_renal') || docDomains.has('infectious_fever'))) {
        return false;
      }
      if (queryDomains.has('gastrointestinal') && (docDomains.has('musculoskeletal') || docDomains.has('urology_renal') || docDomains.has('infectious_fever'))) {
        return false;
      }
      if ((queryDomains.has('infectious_fever') || queryDomains.has('neuro_headache')) && docDomains.has('urology_renal') && !queryDomains.has('urology_renal')) {
        return false;
      }
    }
  }

  let overlap = 0;
  for (const t of querySig) {
    if (docSig.has(t)) overlap++;
  }
  if (querySig.size > 0 && overlap === 0) {
    return false;
  }
  return true;
}

function filterRelevantExternalDocs(docs = [], nlu, intent) {
  return (docs || []).filter(d => isDocRelevantToQuery(d, nlu, intent));
}

function validateCitations(citations = [], evidence = [], nlu, intent, replyText = '') {
  if (intent === 'non_medical_question') return [];
  const lowerReply = String(replyText || '').toLowerCase();
  if (
    lowerReply.includes('cannot verify this medicine') ||
    lowerReply.includes('cannot verify this') ||
    lowerReply.includes('do not have reliable, verified medical information')
  ) {
    return [];
  }

  const evidenceIndex = new Set(
    (evidence || []).map(e => `${String(e.title || '').trim()}::${String(e.url || '').trim()}`)
  );
  const validated = [];
  const seen = new Set();

  for (const c of citations || []) {
    if (!c || !c.title || !c.source) continue;
    const hasValidIdOrUrl = Boolean((c.url && /^https?:\/\//i.test(c.url)) || c.id || c.pmid || c.rxcui);
    if (!hasValidIdOrUrl) continue;

    const key = `${String(c.title).trim()}::${String(c.url || '').trim()}`;
    if (seen.has(key)) continue;

    // Must originate from actual retrieved evidence when evidence list was passed
    if (evidenceIndex.size > 0 && !evidenceIndex.has(key)) continue;

    const matchingEvidence = (evidence || []).find(
      e => `${String(e.title || '').trim()}::${String(e.url || '').trim()}` === key
    );
    if (matchingEvidence && !isDocRelevantToQuery(matchingEvidence, nlu, intent)) {
      continue;
    }

    seen.add(key);
    validated.push({
      title: c.title,
      source: c.source,
      url: c.url,
      ...(c.publishedDate ? { publishedDate: c.publishedDate } : {})
    });
  }

  return validated.slice(0, 6);
}

function validateGeneratedResponse({
  reply = '',
  nlu,
  intent,
  citations = [],
  evidence = [],
  historyContext = null,
  emergencyDetected = false
}) {
  const issues = [];
  const cleanReply = String(reply || '').trim();
  const lower = cleanReply.toLowerCase();

  // Check 1: Non-empty & answers the patient request
  if (!cleanReply || cleanReply.length < 12) {
    issues.push('Check 1 Failed: Response is empty or too short.');
    return { valid: false, passedChecks: 0, totalChecks: 10, issues };
  }

  // Check 2 & 3: Preserves patient message intent, body location & never invents left/right laterality
  if (nlu && !nlu.laterality && /\b(right hand|left hand|right palm|left palm|your right|your left)\b/i.test(lower)) {
    issues.push('Check 3 Failed: Response invented left/right laterality that the patient never stated.');
  }
  if (nlu?.bodyLocation && (intent === 'symptom_description' || intent === 'symptom_clarification')) {
    if ((nlu.bodyLocation.includes('palm') || nlu.bodyLocation.includes('hand')) && !/\b(hand|palm|wrist|finger|tendon)\b/i.test(lower)) {
      issues.push('Check 3 Failed: Response failed to address the patient’s stated hand/palm location.');
    }
    if (nlu.bodyLocation.includes('stomach') && !/\b(stomach|abdom|belly|digest|gastr)\b/i.test(lower)) {
      issues.push('Check 3 Failed: Response failed to address the patient’s stated stomach/abdominal location.');
    }
    if (nlu.bodyLocation.includes('foot') && !/\b(foot|feet|toe|ulcer|wound|shoe|podiatr)\b/i.test(lower)) {
      issues.push('Check 3 Failed: Response failed to address the patient’s stated foot/wound location.');
    }
  }

  // Check 4: Uses conversation history cleanly & never repeats answered questions
  if (nlu?.alreadyAnswered?.includes('subLocation') && /\bwhich part of your hand\b/i.test(lower)) {
    issues.push('Check 4 Failed: Response repeated a hand-location question the patient already answered.');
  }
  if (nlu?.alreadyAnswered?.includes('pressureTenderness') && /\b(is it painful when you press|does it hurt when you press)\b/i.test(lower)) {
    issues.push('Check 4 Failed: Response repeated a pressing-tenderness question the patient already answered.');
  }

  // Check 5: Relevant patient context check (if allergy/condition safety flag active, ensure unguarded suggestion isn't made)
  if (historyContext?.hasRelevantHistory && historyContext.safetyFlags?.some(f => f.toLowerCase().includes('ibuprofen'))) {
    if (/\btake ibuprofen\b|\buse ibuprofen\b|\btry ibuprofen\b/i.test(lower)) {
      issues.push('Check 5 Failed: Suggested Ibuprofen despite documented patient allergy/safety warning.');
    }
  }

  // Check 6 & 7: Document relevance & citation genuineness
  if (intent === 'non_medical_question' && citations.length > 0) {
    issues.push('Check 6/7 Failed: Medical citations attached to a non-medical query.');
  }
  if (citations.length > 0 && evidence.length > 0) {
    const evKeys = new Set(evidence.map(e => `${String(e.title || '').trim()}::${String(e.url || '').trim()}`));
    const ungrounded = citations.some(c => !evKeys.has(`${String(c.title || '').trim()}::${String(c.url || '').trim()}`));
    if (ungrounded) {
      issues.push('Check 7 Failed: Citation does not originate from retrieved evidence.');
    }
  }

  // Check 8: No unsupported disease probability percentages
  if (/\b\d{1,3}%\s*(?:chance|probability|likelihood)\b/i.test(lower)) {
    issues.push('Check 8 Failed: Unvalidated numerical probability assigned to a condition.');
  }

  // Check 9 & 10: Medical safety, non-prescribing, emergency escalation & uncertainty communication
  if (/\b(confirmed diagnosis|you definitely have|i diagnose you with|you should take \d+\s*mg)\b/i.test(lower)) {
    issues.push('Check 9 Failed: Unsafe diagnostic or prescriptive dosing language.');
  }
  if (emergencyDetected && !/\b(112|108|emergency|sos)\b/i.test(lower)) {
    issues.push('Check 9 Failed: Emergency escalation guidance missing 112/108/SOS instruction.');
  }
  if (
    !emergencyDetected &&
    intent !== 'non_medical_question' &&
    !/\b(not a (?:confirmed )?(?:medical )?diagnosis|doctor|physician|clinician|pharmacist|healthcare professional|urgent care|medical attention|medical evaluation|might|possible|could you|let me know|clarif|narrow down)\b/i.test(lower)
  ) {
    issues.push('Check 10 Failed: Missing medical uncertainty / professional evaluation boundary.');
  }

  return {
    valid: issues.length === 0,
    passedChecks: Math.max(0, 10 - issues.length),
    totalChecks: 10,
    issues
  };
}

module.exports = {
  isDocRelevantToQuery,
  filterRelevantExternalDocs,
  validateCitations,
  validateGeneratedResponse
};
