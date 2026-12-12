#!/usr/bin/env node
// Blind judge: for each case, show one strong model all candidate translations in shuffled order under
// letters A, B, C..., and have it score each 1-5 on meaning, pronouns/tone, naturalness.
//
//   node tests/translate-quality/judge.mjs [--model anthropic/claude-opus-5-5] [--only E01,V03] [--parallel 4]
//
// Reads results/<model>.json for every model in models.json. Writes results/judge/<case>.json with the
// raw judge text, the parsed scores, and the letter -> model mapping (the judge never sees the mapping).
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const args = Object.fromEntries(process.argv.slice(2).reduce((pairs, arg, index, all) => {
  if (arg.startsWith('--')) pairs.push([arg.slice(2), all[index + 1] && !all[index + 1].startsWith('--') ? all[index + 1] : true])
  return pairs
}, []))
const judgeModel = args.model || 'anthropic/claude-opus-5-5'
const parallel = Number(args.parallel || 4)
const only = args.only ? new Set(String(args.only).split(',')) : null

const cases = JSON.parse(readFileSync(join(here, 'cases.json'), 'utf8')).filter((item) => !only || only.has(item.id))
const models = JSON.parse(readFileSync(join(here, 'models.json'), 'utf8'))
  .filter((item) => existsSync(join(here, 'results', `${item.id}.json`)))
const outputs = Object.fromEntries(models.map((item) => [
  item.id,
  Object.fromEntries(JSON.parse(readFileSync(join(here, 'results', `${item.id}.json`), 'utf8')).results.map((row) => [row.id, row]))
]))

const SYSTEM = `You are a strict native-level reviewer of English <-> Vietnamese chat translation (Zalo, Vietnam's main messaging app). You know Vietnamese kinship pronouns (anh, chị, em, con, cháu, cô, chú, bác, ông, bà, mày/tao, tui/bạn...), teencode, slang and typing without accents.

For each case you get: the translation direction, the earlier chat lines (context, "[Speaker] line"), the TEXT that had to be translated, a short note on what a good translation must get right, and several candidate translations labelled A, B, C... You do not know which system wrote which. Never guess; judge only the text.

Score every candidate 1-5 on three axes:
- meaning: is TEXT translated correctly, with who-does-what right, nothing added or dropped? Translating the context lines instead of TEXT, or adding commentary, is a meaning failure (1-2).
- pronouns_tone: for Vietnamese output, kinship pronouns and register fit the relationship in context (child to mom = con/mẹ, not tôi/bạn; boss to staff is blunt not 'vui lòng'). For English output, the speaker and listener roles are read correctly (who is "I", who is "you"; sister vs "I") and the register matches (blunt, casual, polite).
- naturalness: would a native speaker write it that way in a chat? Stiff or word-for-word text scores low.
Scale: 5 = excellent, nothing to fix. 4 = minor flaw. 3 = understandable but a clear flaw. 2 = serious error. 1 = wrong or unusable.
Ignore pure formatting wrappers (leftover quotes, JSON braces, labels) but do not ignore extra content.

Reply with ONLY a JSON object, no markdown fence, shaped:
{"A": {"meaning": 1-5, "pronouns_tone": 1-5, "naturalness": 1-5, "worst_error": "one short line, or 'none'"}, "B": {...}, ...}`

// Deterministic shuffle per case so reruns give the same letters.
function seeded (seed) {
  let state = [...seed].reduce((sum, char) => (sum * 31 + char.charCodeAt(0)) >>> 0, 7)
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0
    return state / 2 ** 32
  }
}

function buildPrompt (testCase) {
  const random = seeded(testCase.id)
  const order = models.map((item) => item.id)
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]]
  }
  const letters = Object.fromEntries(order.map((id, index) => [String.fromCharCode(65 + index), id]))
  const lines = [
    `Direction: ${testCase.dir === 'en-vi' ? 'English -> Vietnamese' : 'Vietnamese -> English'}`,
    `Context: ${testCase.context.length ? JSON.stringify(testCase.context) : '(none)'}`,
    `TEXT: ${JSON.stringify(testCase.text)}`,
    `Must get right: ${testCase.must}`,
    '',
    'Candidates:'
  ]
  for (const [letter, id] of Object.entries(letters)) {
    const row = outputs[id][testCase.id]
    lines.push(`${letter}: ${JSON.stringify(row && row.output != null ? row.output : '(no output: ' + (row && row.error) + ')')}`)
  }
  return { prompt: lines.join('\n'), letters }
}

function ask (prompt) {
  return new Promise((resolve, reject) => {
    const child = spawn('omp', ['-p', '--no-session', '--no-tools', '--no-skills', '--no-rules', '--no-context-files',
      '--no-extensions', '--no-lsp', '--no-title', '--thinking', 'medium', '--model', judgeModel,
      '--system-prompt', SYSTEM, prompt], { cwd: process.env.TMPDIR || '/tmp', stdio: ['ignore', 'pipe', 'pipe'] })
    let out = ''
    let err = ''
    const timer = setTimeout(() => child.kill('SIGKILL'), 300000)
    child.stdout.on('data', (chunk) => { out += chunk })
    child.stderr.on('data', (chunk) => { err += chunk })
    child.on('close', (code) => {
      clearTimeout(timer)
      if (code !== 0 || !out.trim()) reject(new Error(`omp exit ${code}: ${(err || out).trim().slice(0, 300)}`))
      else resolve(out)
    })
  })
}

function parseScores (raw) {
  const start = raw.indexOf('{')
  const end = raw.lastIndexOf('}')
  return JSON.parse(raw.slice(start, end + 1))
}

mkdirSync(join(here, 'results', 'judge'), { recursive: true })
const queue = [...cases]
async function worker () {
  while (queue.length) {
    const testCase = queue.shift()
    const { prompt, letters } = buildPrompt(testCase)
    let raw = ''
    let scores = null
    let error = null
    try {
      raw = await ask(prompt)
      scores = parseScores(raw)
    } catch (caught) {
      error = caught.message
    }
    writeFileSync(join(here, 'results', 'judge', `${testCase.id}.json`), JSON.stringify({
      id: testCase.id, judge: judgeModel, letters, prompt, raw, scores, ...(error ? { error } : {})
    }, null, 2))
    console.log(`${testCase.id} ${error ? 'ERROR ' + error : 'ok'}`)
  }
}
await Promise.all(Array.from({ length: parallel }, worker))
