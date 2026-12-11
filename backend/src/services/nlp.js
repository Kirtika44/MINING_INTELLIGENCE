'use strict'

/**
 * Small, explainable NLP pipeline for Ask LANZEY.
 *
 * This is rule-based NLP (not a trained language model): it normalizes and
 * tokenizes a question, classifies its mining-domain intent with a synonym
 * lexicon, and extracts year/site entities so the query engine can retrieve
 * matching database records.
 */

const INTENT_TERMS = {
  production_query: [
    'production', 'produced', 'producing', 'output', 'tonnage', 'tonnes',
    'coal mined', 'coal output', 'extraction',
  ],
  geology_query: [
    'geology', 'geological', 'seam', 'strata', 'formation', 'fault',
    'overburden', 'depth', 'gcv',
  ],
  reserve_query: [
    'reserve', 'reserves', 'resource', 'resources', 'mineable', 'resource estimate',
  ],
  machinery_query: [
    'machine', 'machinery', 'equipment', 'fleet', 'excavator', 'dumper',
    'dragline', 'breakdown', 'maintenance',
  ],
  environment_query: [
    'environment', 'environmental', 'compliance', 'pollution', 'emission',
    'dust', 'water quality', 'air quality',
  ],
  risk_query: [
    'risk', 'hazard', 'safety', 'accident', 'incident', 'unsafe',
  ],
  document_query: [
    'document', 'documents', 'report', 'reports', 'file', 'files', 'uploaded',
  ],
  dispatch_query: [
    'dispatch', 'transport', 'shipment', 'railway', 'rake',
  ],
}

function normalizeText(value) {
  return String(value || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

function tokenize(value) {
  const normalized = normalizeText(value)
  return normalized ? normalized.split(/\s+/) : []
}

function containsPhrase(normalizedQuestion, phrase) {
  const normalizedPhrase = normalizeText(phrase)
  const boundedQuestion = ` ${normalizeText(normalizedQuestion)} `
  return boundedQuestion.includes(` ${normalizedPhrase} `)
}

function classifyIntent(normalizedQuestion) {
  const scores = Object.entries(INTENT_TERMS).map(([intent, terms]) => {
    const matchedTerms = terms.filter(term => containsPhrase(normalizedQuestion, term))
    return { intent, score: matchedTerms.length, matchedTerms }
  }).sort((a, b) => b.score - a.score)

  const best = scores[0]
  if (!best || best.score === 0) {
    return { intent: 'general', matchedTerms: [], confidence: 0 }
  }

  const tied = scores.filter(item => item.score === best.score)
  // Generic "report/document" wording should not hide a clear domain intent.
  const selected = tied.find(item => item.intent !== 'document_query')
    || (tied.length === 1 ? tied[0] : null)
  if (!selected) {
    return { intent: 'general', matchedTerms: [], confidence: 0 }
  }

  const second = scores.find(item =>
    item.intent !== selected.intent && item.intent !== 'document_query'
  )
  // This is a rule-match strength, not a statistical probability.
  const confidence = Math.min(0.95, 0.55 + (selected.score / (selected.score + (second?.score || 0) + 1)) * 0.4)
  return {
    intent: selected.intent,
    matchedTerms: selected.matchedTerms,
    confidence: Number(confidence.toFixed(2)),
  }
}

function extractEntities(normalizedQuestion, sites = []) {
  let years = [...new Set((normalizedQuestion.match(/\b(?:19|20)\d{2}\b/g) || []).map(Number))]
    .sort((a, b) => a - b)

  // Convert phrases such as "last 5 years" into an explicit calendar-year range.
  const relativeYears = normalizedQuestion.match(/\b(?:last|past|previous)\s+(\d{1,2})\s+years?\b/)
  if (years.length === 0 && relativeYears) {
    const count = Math.max(1, Math.min(Number(relativeYears[1]), 10))
    const currentYear = new Date().getFullYear()
    years = Array.from({ length: count }, (_, index) => currentYear - count + index + 1)
  }

  // Match the longest known mine/site name first to avoid partial matches.
  const candidates = sites
    .flatMap(site => [
      { match: site.name, name: site.name, code: site.code || null },
      { match: site.code, name: site.name, code: site.code || null },
    ])
    .filter(site => site.match)
    .sort((a, b) => normalizeText(b.match).length - normalizeText(a.match).length)

  const matchedSite = candidates.find(site => containsPhrase(normalizedQuestion, site.match))

  return {
    years,
    siteName: matchedSite?.name || null,
    siteCode: matchedSite?.code || null,
  }
}

/**
 * Analyze a user's natural-language mining question.
 * @param {string} question
 * @param {{name: string, code?: string}[]} sites known mines from the database
 */
function analyzeQuestion(question, sites = []) {
  const normalizedQuestion = normalizeText(question)
  const tokens = tokenize(question)
  const classification = classifyIntent(` ${normalizedQuestion} `)
  const entities = extractEntities(normalizedQuestion, sites)

  return {
    intent: classification.intent,
    confidence: classification.confidence,
    matchedTerms: classification.matchedTerms,
    tokens,
    entities,
  }
}

module.exports = { analyzeQuestion, normalizeText, tokenize }
