#!/usr/bin/env node
// Measure token use per message for the cloud models. Same prompt and thinking level as run.mjs,
// through `omp --mode json`, which prints the provider's usage numbers. Translations in results/<model>.json
// and the judge are not touched.
//
//   node tests/translate-quality/usage.mjs                      every cloud model, every case, one run each
//   node tests/translate-quality/usage.mjs --model gpt-6-luna   one model (comma list allowed)  [--only E01,V03]
//   node tests/translate-quality/usage.mjs --context            same 5 cases with a 10-line context (default models: Astra, Luna)
//
// Writes results/usage/<model>.json. Each case row keeps the raw usage numbers; report.mjs does the maths.
// `harnessInput` = prompt tokens of a near-empty request ("." / "."): what omp adds on top of the ZaDark prompt.
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { performance } from 'node:perf_hooks'
import { cloudPrompt, ompArgs } from './omp.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const args = Object.fromEntries(process.argv.slice(2).reduce((pairs, arg, index, all) => {
  if (arg.startsWith('--')) pairs.push([arg.slice(2), all[index + 1] && !all[index + 1].startsWith('--') ? all[index + 1] : true])
  return pairs
}, []))

const CONTEXT_LINES = 10
const CONTEXT_CASES = ['E01', 'E06', 'E10', 'V02', 'V09'] // 3 EN→VI, 2 VI→EN
const CONTEXT_DEFAULT_MODELS = ['gpt-6.3-astra', 'gpt-6-luna']
const CONCURRENCY = 4

const models = JSON.parse(readFileSync(join(here, 'models.json'), 'utf8')).filter((item) => item.kind === 'omp')
const wanted = typeof args.model === 'string' ? args.model.split(',') : (args.context ? CONTEXT_DEFAULT_MODELS : models.map((item) => item.id))
const unknown = wanted.filter((id) => !models.some((item) => item.id === id))
if (unknown.length) {
  console.error(`Unknown or non-cloud model: ${unknown.join(', ')}. Usage: usage.mjs [--model <${models.map((item) => item.id).join('|')}>] [--context] [--only ID,ID]`)
  process.exit(2)
}
const only = args.only ? new Set(String(args.only).split(',')) : null
const allCases = JSON.parse(readFileSync(join(here, 'cases.json'), 'utf8'))

// One omp call; returns the provider's usage summed over assistant messages.
function callOmp (model, system, user) {
  return new Promise((resolve, reject) => {
    const started = performance.now()
    const child = spawn('omp', ompArgs(model, system, user, ['--mode', 'json']), { cwd: process.env.TMPDIR || '/tmp', stdio: ['ignore', 'pipe', 'pipe'] })
    let out = ''
    let err = ''
    const timer = setTimeout(() => child.kill('SIGKILL'), 180000)
    child.stdout.on('data', (chunk) => { out += chunk })
    child.stderr.on('data', (chunk) => { err += chunk })
    child.on('close', (code) => {
      clearTimeout(timer)
      const usage = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, totalTokens: 0, ompCost: 0 }
      let text = ''
      let seen = false
      for (const line of out.split('\n')) {
        let event
        try { event = JSON.parse(line) } catch (error) { continue }
        if (event.type !== 'message_end' || event.message?.role !== 'assistant') continue
        const used = event.message.usage
        if (!used) continue
        seen = true
        for (const key of ['input', 'output', 'cacheRead', 'cacheWrite', 'totalTokens']) usage[key] += used[key] || 0
        usage.ompCost += used.cost?.total || 0
        text = (event.message.content || []).filter((part) => part.type === 'text').map((part) => part.text).join('')
      }
      if (code !== 0 || !seen) reject(new Error(`omp exit ${code}: ${(err || out).trim().slice(0, 300)}`))
      else resolve({ ...usage, ms: Math.round(performance.now() - started), text: text.trim() })
    })
  })
}

// Last CONTEXT_LINES lines of chat before the message: lines from the other cases first, the case's own context nearest the message.
function longContext (testCase) {
  const index = allCases.indexOf(testCase)
  const others = [...allCases.slice(index + 1), ...allCases.slice(0, index)].flatMap((item) => item.context)
  const need = Math.max(0, CONTEXT_LINES - testCase.context.length)
  return [...others.slice(0, need), ...testCase.context]
}

async function pool (items, work) {
  const rows = new Array(items.length)
  let next = 0
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, items.length) }, async () => {
    while (next < items.length) {
      const i = next++
      rows[i] = await work(items[i])
    }
  }))
  return rows
}

async function measure (model, testCase) {
  const target = testCase.dir === 'en-vi' ? 'vi' : 'en'
  const { system, user } = cloudPrompt(testCase, target)
  let row
  try {
    const { text, ...used } = await callOmp(model, system, user)
    row = { id: testCase.id, dir: testCase.dir, contextLines: testCase.context.length, ...used, translation: text }
  } catch (error) {
    row = { id: testCase.id, dir: testCase.dir, contextLines: testCase.context.length, error: error.message }
  }
  console.log(`${model.id} ${testCase.id} ${row.error ? 'ERROR ' + row.error : `in ${row.input + row.cacheRead + row.cacheWrite} out ${row.output}`}`)
  return row
}

// Merge new rows into the saved ones by id so --only reruns keep the rest.
const merge = (saved, fresh) => {
  const byId = new Map((saved || []).map((row) => [row.id, row]))
  for (const row of fresh) byId.set(row.id, row)
  return [...byId.values()]
}

mkdirSync(join(here, 'results', 'usage'), { recursive: true })
for (const id of wanted) {
  const model = models.find((item) => item.id === id)
  const file = join(here, 'results', 'usage', `${id}.json`)
  const saved = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {}
  const header = { model: id, label: model.label, ompModel: model.model, thinking: model.thinking }

  if (args.context) {
    const picked = allCases.filter((item) => CONTEXT_CASES.includes(item.id) && (!only || only.has(item.id)))
    const rows = await pool(picked, (item) => measure(model, { ...item, context: longContext(item) }))
    writeFileSync(file, JSON.stringify({
      ...saved,
      ...header,
      withContext: { contextLines: CONTEXT_LINES, ranAt: new Date().toISOString(), results: merge(saved.withContext?.results, rows) }
    }, null, 2))
    continue
  }

  const harness = await callOmp(model, '.', '.').catch((error) => { console.error(`${id}: harness baseline failed: ${error.message}`) })
  const picked = allCases.filter((item) => !only || only.has(item.id))
  const rows = await pool(picked, (item) => measure(model, item))
  writeFileSync(file, JSON.stringify({
    ...saved,
    ...header,
    ranAt: new Date().toISOString(),
    ...(harness ? { harnessInput: harness.input + harness.cacheRead + harness.cacheWrite } : {}),
    results: merge(saved.results, rows)
  }, null, 2))
}
