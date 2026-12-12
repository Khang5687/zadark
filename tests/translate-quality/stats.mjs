// Shared by report.mjs and comparison.mjs: load results, judge scores and usage, and the numbers derived from them.
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

export const here = dirname(fileURLToPath(import.meta.url))
export const cases = JSON.parse(readFileSync(join(here, 'cases.json'), 'utf8'))
export const models = JSON.parse(readFileSync(join(here, 'models.json'), 'utf8')).filter((item) => existsSync(join(here, 'results', `${item.id}.json`)))
export const results = Object.fromEntries(models.map((item) => [
  item.id,
  Object.fromEntries(JSON.parse(readFileSync(join(here, 'results', `${item.id}.json`), 'utf8')).results.map((row) => [row.id, row]))
]))

// score[model][caseId] = { meaning, pronouns_tone, naturalness, worst_error }
export const score = Object.fromEntries(models.map((item) => [item.id, {}]))
for (const testCase of cases) {
  const file = join(here, 'results', 'judge', `${testCase.id}.json`)
  if (!existsSync(file)) continue
  const judged = JSON.parse(readFileSync(file, 'utf8'))
  if (!judged.scores) continue
  for (const [letter, id] of Object.entries(judged.letters)) if (judged.scores[letter]) score[id][testCase.id] = judged.scores[letter]
}

export const mean = (list) => list.reduce((sum, value) => sum + value, 0) / (list.length || 1)
export const percentile = (list, p) => {
  const sorted = [...list].sort((a, b) => a - b)
  return sorted[Math.min(sorted.length - 1, Math.ceil(p * sorted.length) - 1)]
}
export const fixed = (value, digits = 2) => value.toFixed(digits)
export const seconds = (ms) => (ms / 1000).toFixed(1)
export const total = (entry) => entry.meaning + entry.pronouns_tone + entry.naturalness

// Mean score of the 3 axes over every judged case, and how many cases have an axis <= 2.
export function overall (model) {
  const scored = cases.map((item) => score[model.id][item.id]).filter(Boolean)
  return {
    mean: mean(scored.map((entry) => total(entry) / 3)),
    bad: scored.filter((entry) => Math.min(entry.meaning, entry.pronouns_tone, entry.naturalness) <= 2).length,
    n: scored.length,
    secondsMedian: percentile(cases.map((item) => results[model.id][item.id].ms), 0.5) / 1000
  }
}

// ---- token use and cost (results/usage/<model>.json from usage.mjs; prices in models.json) ----
export const usage = Object.fromEntries(models.map((item) => {
  const file = join(here, 'results', 'usage', `${item.id}.json`)
  return [item.id, existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : null]
}))
const promptTokens = (row) => row.input + row.cacheRead + row.cacheWrite
export const usd = (value) => `$${value >= 0.1 ? value.toFixed(2) : value.toFixed(3)}`

// Extra prompt tokens of a 10-line context (measured on Astra and Luna), vs the test prompt's own 1-2 context lines.
let fallback = null
function fallbackExtraIn () {
  if (fallback == null) {
    const own = Object.values(usage).filter((data) => data?.withContext).map((data) => {
      const base = new Map(data.results.map((row) => [row.id, row]))
      return mean(data.withContext.results.filter((row) => !row.error && base.has(row.id)).map((row) => promptTokens(row) - promptTokens(base.get(row.id))))
    })
    fallback = own.length ? mean(own) : 0
  }
  return fallback
}

// Cost of one message = (prompt tokens - omp's own prompt) x input price + output tokens x output price.
// omp's own prompt (`harnessInput`, measured per model with a "." / "." request) is not part of a ZaDark request.
// "With context": the as-tested cost plus the extra prompt tokens of the 10-line runs x input price.
export function usageSummary (model) {
  const data = usage[model.id]
  if (!data || !model.price) return null
  // Kiro (Grok) reports no usage: every row is 0. Not measured.
  const rows = data.results.filter((row) => !row.error && row.totalTokens > 0)
  if (!rows.length) return null
  const harness = data.harnessInput || 0
  const tokensIn = rows.map((row) => Math.max(1, promptTokens(row) - harness))
  const tokensOut = rows.map((row) => row.output)
  const perMessage = rows.map((row, index) => (tokensIn[index] * model.price.input + tokensOut[index] * model.price.output) / 1e6)
  const per1000 = mean(perMessage) * 1000
  const deltas = (data.withContext?.results || []).filter((row) => !row.error).map((row) => {
    const base = rows.find((item) => item.id === row.id)
    return base ? promptTokens(row) - promptTokens(base) : null
  }).filter((value) => value != null)
  const extraIn = deltas.length ? mean(deltas) : null
  return {
    n: rows.length,
    errors: data.results.length - rows.length,
    harness,
    medIn: percentile(tokensIn, 0.5),
    medOut: percentile(tokensOut, 0.5),
    rawIn: percentile(rows.map(promptTokens), 0.5),
    per1000,
    extraIn: extraIn ?? fallbackExtraIn(),
    contextMeasured: extraIn != null,
    // Models without their own 10-line run get the average extra prompt of the models that have one (an estimate).
    withContext: per1000 + (extraIn ?? fallbackExtraIn()) * model.price.input / 1e3
  }
}
