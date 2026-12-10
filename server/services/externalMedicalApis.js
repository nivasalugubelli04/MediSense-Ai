// Live Public Medical Knowledge API Connectors
// Sources: MedlinePlus (NIH/NLM), openFDA (FDA), RxNorm (NIH/NLM), PubMed E-utilities (NCBI)
// Uses strict timeouts and in-memory TTL caching; never invents data when offline.

const CACHE = new Map();
const CACHE_TTL_MS = 1000 * 60 * 15; // 15 minutes
const TIMEOUT_MS = 4500;

function stripXmlHtml(str = '') {
  return String(str || '')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

async function fetchWithTimeout(url) {
  const cached = CACHE.get(url);
  if (cached && Date.now() - cached.ts < CACHE_TTL_MS) {
    return cached.data;
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const resp = await fetch(url, {
      signal: controller.signal,
      headers: { 'User-Agent': 'MediSense-AI/3.0 (Medical-Education-Assistant)' }
    });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const contentType = resp.headers.get('content-type') || '';
    const data = contentType.includes('json') ? await resp.json() : await resp.text();
    CACHE.set(url, { ts: Date.now(), data });
    return data;
  } finally {
    clearTimeout(timer);
  }
}

async function queryMedlinePlus(term, maxResults = 2) {
  const cleanTerm = String(term || '').trim().slice(0, 100);
  if (!cleanTerm) return [];
  try {
    const url = `https://wsearch.nlm.nih.gov/ws/query?db=healthTopics&term=${encodeURIComponent(cleanTerm)}&retmax=${maxResults}`;
    const xml = await fetchWithTimeout(url);
    if (typeof xml !== 'string') return [];

    const docs = [];
    const docMatches = xml.match(/<document\b[\s\S]*?<\/document>/g) || [];
    for (const block of docMatches.slice(0, maxResults)) {
      const urlMatch = block.match(/url="([^"]+)"/);
      const titleMatch = block.match(/<content name="title">([\s\S]*?)<\/content>/);
      const summaryMatch = block.match(/<content name="FullSummary">([\s\S]*?)<\/content>/) ||
        block.match(/<content name="snippet">([\s\S]*?)<\/content>/);

      const title = stripXmlHtml(titleMatch?.[1] || '');
      const summary = stripXmlHtml(summaryMatch?.[1] || '').slice(0, 650);
      if (title && summary) {
        docs.push({
          title,
          source: 'MedlinePlus (NIH / National Library of Medicine)',
          url: urlMatch?.[1] || 'https://medlineplus.gov/',
          publishedDate: new Date().toISOString().slice(0, 10),
          content: summary
        });
      }
    }
    return docs;
  } catch {
    return [];
  }
}

async function queryOpenFdaDrugLabel(drugName) {
  const cleanName = String(drugName || '').replace(/[^a-zA-Z0-9\s-]/g, '').trim();
  if (!cleanName) return null;

  try {
    const encoded = encodeURIComponent(`openfda.generic_name:"${cleanName}" OR openfda.brand_name:"${cleanName}"`);
    const url = `https://api.fda.gov/drug/label.json?search=${encoded}&limit=1`;
    const json = await fetchWithTimeout(url);
    const hit = json?.results?.[0];
    if (!hit) return null;

    const pick = (arr) => stripXmlHtml(Array.isArray(arr) ? arr[0] : (arr || '')).slice(0, 520);
    return {
      genericName: hit.openfda?.generic_name?.[0] || cleanName,
      brandNames: (hit.openfda?.brand_name || []).slice(0, 4),
      drugCategory: (hit.openfda?.pharm_class_epc || hit.openfda?.pharm_class_moa || []).slice(0, 2),
      route: (hit.openfda?.route || []).slice(0, 3),
      indications: pick(hit.indications_and_usage || hit.purpose),
      warnings: pick(hit.boxed_warning || hit.warnings || hit.warnings_and_cautions),
      sideEffects: pick(hit.adverse_reactions),
      contraindications: pick(hit.contraindications),
      interactions: pick(hit.drug_interactions),
      precautions: pick(hit.precautions || hit.do_not_use || hit.ask_doctor),
      agePrecautions: pick(hit.pediatric_use || hit.geriatric_use),
      pregnancyPrecautions: pick(hit.pregnancy || hit.nursing_mothers),
      source: 'openFDA Official Drug Label (U.S. FDA)',
      url: `https://dailymed.nlm.nih.gov/dailymed/search.cfm?labeltype=all&query=${encodeURIComponent(cleanName)}`,
      publishedDate: hit.effective_time || new Date().toISOString().slice(0, 10)
    };
  } catch {
    return null;
  }
}

async function queryRxNormDrug(drugName) {
  const cleanName = String(drugName || '').replace(/[^a-zA-Z0-9\s-]/g, '').trim();
  if (!cleanName) return null;
  try {
    const rxcuiData = await fetchWithTimeout(`https://rxnav.nlm.nih.gov/REST/rxcui.json?name=${encodeURIComponent(cleanName)}&search=2`);
    const rxcui = rxcuiData?.idGroup?.rxnormId?.[0];
    if (!rxcui) return null;

    const propsData = await fetchWithTimeout(`https://rxnav.nlm.nih.gov/REST/rxcui/${rxcui}/properties.json`);
    const props = propsData?.properties;
    return {
      rxcui,
      name: props?.name || cleanName,
      tty: props?.tty || '',
      source: 'RxNorm (NIH / National Library of Medicine)',
      url: `https://mor.nlm.nih.gov/RxNav/search?searchBy=RXCUI&searchTerm=${rxcui}`
    };
  } catch {
    return null;
  }
}

async function queryPubMedCitations(query, maxResults = 2) {
  const cleanQ = String(query || '').trim().slice(0, 100);
  if (!cleanQ) return [];
  try {
    const searchUrl = `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi?db=pubmed&term=${encodeURIComponent(cleanQ)}&sort=relevance&retmax=${maxResults}&retmode=json`;
    const searchData = await fetchWithTimeout(searchUrl);
    const ids = searchData?.esearchresult?.idlist || [];
    if (!ids.length) return [];

    const sumUrl = `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi?db=pubmed&id=${ids.join(',')}&retmode=json`;
    const sumData = await fetchWithTimeout(sumUrl);
    const result = sumData?.result || {};

    return ids.map(pmid => {
      const item = result[pmid];
      if (!item?.title) return null;
      return {
        pmid,
        title: stripXmlHtml(item.title),
        journal: item.fulljournalname || item.source || 'PubMed Indexed Journal',
        publishedDate: item.pubdate || '',
        source: `PubMed (${item.source || 'NCBI'})`,
        url: `https://pubmed.ncbi.nlm.nih.gov/${pmid}/`
      };
    }).filter(Boolean);
  } catch {
    return [];
  }
}

module.exports = {
  queryMedlinePlus,
  queryOpenFdaDrugLabel,
  queryRxNormDrug,
  queryPubMedCitations
};
