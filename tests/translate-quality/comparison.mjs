#!/usr/bin/env node
// Rebuild src/pc/local-translate/model-comparison.json (the in-app model comparison) from the test results.
//   node tests/translate-quality/comparison.mjs [--check]     --check: exit 1 when the saved file is out of date
//
// One row per model ZaDark offers (API_KEY_PROVIDERS in cloud-provider.js), plus one ChatGPT sign-in row per
// tested GPT model and one row per local model. A model without a test run is `tested: false` with null numbers.
// Every row has a display name in `label` (the tested name, else pi-ai's catalog name, else a cleaned id).
// Rules that come from owner decisions (.agents/decisions/translate-revamp.md):
//   - same-model-any-route: the same model on another provider is the same tested model. Those rows keep the numbers,
//     are `tested: true` and say where the test ran in `testedVia` (and `standIn: true`): DeepSeek V4.1 Flash (run on
//     the Mistral platform), Grok 4.7 (run through Kiro), OpenRouter's copies of GPT-6 Luna, GPT-6.3 Astra and Sonnet 5.5.
//   - Q33: Mistral stays untested until the owner decides: `tested: false` even though a run exists.
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { models, overall, usageSummary, here } from './stats.mjs'

// The pi-ai catalog is only read for model names; keep it away from the real ~/.zadark.
const scratchDir = mkdtempSync(join(tmpdir(), 'zadark-comparison-'))
process.env.ZADARK_LOCAL_TRANSLATE_DIR = scratchDir
process.on('exit', () => rmSync(scratchDir, { recursive: true, force: true }))
const require = createRequire(import.meta.url)
const { API_KEY_PROVIDERS } = require('../../src/pc/local-translate/cloud-provider.js')
const { loadPiAi } = require('../../src/pc/local-translate/cloud-ai.js')
const { models: catalog } = await loadPiAi()
const outputFile = join(here, '..', '..', 'src', 'pc', 'local-translate', 'model-comparison.json')

// "<zadark provider>:<model id ZaDark sends>" -> id in models.json
const TESTED = {
  'anthropic:claude-sonnet-5-5': 'claude-sonnet-5-5',
  'anthropic:claude-haiku-5-5': 'claude-haiku-5-5',
  'anthropic:claude-haiku-4-5': 'claude-haiku-4-5',
  'openai:gpt-6-luna': 'gpt-6-luna',
  'openai:gpt-6.3-astra': 'gpt-6.3-astra',
  'openai:gpt-5.6-luna': 'gpt-5.6-luna',
  'deepseek:deepseek-flash': 'deepseek-v4-1-flash',
  'xai:grok-4.7': 'grok-4.7',
  'mistral:mistral-large-4': 'mistral-large-4',
  'mistral:mistral-small-latest': 'mistral-small',
  'openrouter:openai/gpt-6-luna': 'gpt-6-luna',
  'openrouter:openai/gpt-6.3-astra': 'gpt-6.3-astra',
  'openrouter:anthropic/claude-sonnet-5.5': 'claude-sonnet-5-5'
}
// Rows measured on another route than their own: where the test ran.
const TESTED_VIA = {
  'deepseek:deepseek-flash': 'Mistral',
  'xai:grok-4.7': 'Kiro',
  'openrouter:openai/gpt-6-luna': 'ChatGPT',
  'openrouter:openai/gpt-6.3-astra': 'ChatGPT',
  'openrouter:anthropic/claude-sonnet-5.5': 'Anthropic'
}
const NOT_TESTED_YET = new Set(['mistral:mistral-large-4', 'mistral:mistral-small-latest'])
const LOCAL = { 'translategemma-4b-it': 'local-4b', 'translategemma-12b-it': 'local-12b' }

const round = (value, digits) => Math.round(value * 10 ** digits) / 10 ** digits
const money = (value) => round(value, value >= 0.1 ? 2 : 3)
const byId = (id) => models.find((item) => item.id === id)

function numbers (id) {
  const model = byId(id)
  const { mean, bad, secondsMedian } = overall(model)
  return { score: round(mean, 2), bad, secondsMedian: round(secondsMedian, 1), summary: usageSummary(model) }
}

const rows = []
// "google/gemma-4-31b-it:free" -> "Gemma 4 31B It (free)"
function cleanId (id) {
  const free = /:free$/.test(id)
  const base = id.replace(/:free$/, '').split('/').pop().replace(/[-_]+/g, ' ')
  const words = base.replace(/\b[a-z]/g, (letter) => letter.toUpperCase())
  return free ? `${words} (free)` : words
}
function displayName (provider, model) {
  const found = catalog.getModel(provider, model)
  // OpenRouter names start with the vendor: "Google: Gemini 3.8 Flash"
  const name = found && typeof found.name === 'string' ? found.name.trim().replace(/^[A-Za-z0-9. -]+:\s+/, '') : ''
  return name || cleanId(model)
}
const untested = (provider, model) => ({ provider, model, label: displayName(provider, model), score: null, bad: null, secondsMedian: null, costPer1000: null, standIn: false, tested: false })

// ChatGPT sign-in: the same GPT models, no money, the plan's limit.
for (const [key, id] of Object.entries(TESTED)) {
  const [provider, model] = key.split(':')
  if (provider !== 'openai') continue
  const found = numbers(id)
  rows.push({ provider: 'chatgpt', model, label: byId(id).short, score: found.score, bad: found.bad, secondsMedian: found.secondsMedian, costPer1000: null, plan: true, standIn: false, tested: true })
}

for (const [provider, info] of Object.entries(API_KEY_PROVIDERS)) {
  for (const { id: model } of info.models) {
    const key = `${provider}:${model}`
    const id = TESTED[key]
    if (!id || NOT_TESTED_YET.has(key)) { rows.push(untested(provider, model)); continue }
    const found = numbers(id)
    const standIn = key in TESTED_VIA
    rows.push({
      provider,
      model,
      label: byId(id).short.replace(/\*$/, ''),
      score: found.score,
      bad: found.bad,
      secondsMedian: found.secondsMedian,
      costPer1000: found.summary ? money(found.summary.withContext) : null,
      ...(found.summary && !found.summary.contextMeasured ? { costEstimated: true } : {}),
      ...(standIn ? { testedVia: TESTED_VIA[key] } : {}),
      standIn,
      tested: true
    })
  }
}

for (const [model, id] of Object.entries(LOCAL)) {
  const found = numbers(id)
  rows.push({ provider: 'local', model, label: byId(id).short.replace(' (local)', ''), score: found.score, bad: found.bad, secondsMedian: found.secondsMedian, costPer1000: 0, standIn: false, tested: true })
}

// Day of the newest translation run (UTC).
const date = models.map((item) => JSON.parse(readFileSync(join(here, 'results', `${item.id}.json`), 'utf8')).ranAt).sort().pop()
const file = {
  testedAt: date.slice(0, 10),
  method: '30 tin nhắn Zalo (15 mỗi chiều Anh→Việt và Việt→Anh), chấm mù bởi AI; giá là US$ cho 1.000 tin nhắn kèm 10 dòng ngữ cảnh.',
  detailsUrl: 'https://github.com/Khang5687/zadark/blob/main/docs/so-sanh-model.md',
  models: rows
}
const text = JSON.stringify(file, null, 2) + '\n'

if (process.argv.includes('--check')) {
  let saved = ''
  try { saved = readFileSync(outputFile, 'utf8') } catch (error) {}
  if (saved !== text) { console.error('model-comparison.json is out of date: run node tests/translate-quality/comparison.mjs'); process.exit(1) }
} else {
  writeFileSync(outputFile, text)
  console.log(`wrote ${rows.length} rows to ${outputFile}`)
}
