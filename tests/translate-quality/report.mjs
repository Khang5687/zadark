#!/usr/bin/env node
// Print the tables for docs/translate-quality.md from results/*.json and results/judge/*.json.
//   node tests/translate-quality/report.mjs
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const cases = JSON.parse(readFileSync(join(here, 'cases.json'), 'utf8'))
const models = JSON.parse(readFileSync(join(here, 'models.json'), 'utf8')).filter((item) => existsSync(join(here, 'results', `${item.id}.json`)))
const results = Object.fromEntries(models.map((item) => [
  item.id,
  Object.fromEntries(JSON.parse(readFileSync(join(here, 'results', `${item.id}.json`), 'utf8')).results.map((row) => [row.id, row]))
]))

// score[model][caseId] = { meaning, pronouns_tone, naturalness, worst_error }
const score = Object.fromEntries(models.map((item) => [item.id, {}]))
for (const testCase of cases) {
  const file = join(here, 'results', 'judge', `${testCase.id}.json`)
  if (!existsSync(file)) continue
  const judged = JSON.parse(readFileSync(file, 'utf8'))
  if (!judged.scores) continue
  for (const [letter, id] of Object.entries(judged.letters)) if (judged.scores[letter]) score[id][testCase.id] = judged.scores[letter]
}

const mean = (list) => list.reduce((sum, value) => sum + value, 0) / (list.length || 1)
const percentile = (list, p) => {
  const sorted = [...list].sort((a, b) => a - b)
  return sorted[Math.min(sorted.length - 1, Math.ceil(p * sorted.length) - 1)]
}
const fixed = (value, digits = 2) => value.toFixed(digits)
const seconds = (ms) => (ms / 1000).toFixed(1)
const total = (entry) => entry.meaning + entry.pronouns_tone + entry.naturalness

console.log('## Scores and speed (mean 1-5; time = median / p90 seconds per message)\n')
console.log('| Model | Direction | Meaning | Pronouns/tone | Natural | Mean of 3 | Bad (any axis <= 2) | Meaning <= 2 | Pronouns <= 2 | Time median / p90 | Format leak |')
console.log('|---|---|---|---|---|---|---|---|---|---|---|')
for (const model of models) {
  for (const dir of ['en-vi', 'vi-en', 'all']) {
    const ids = cases.filter((item) => dir === 'all' || item.dir === dir).map((item) => item.id)
    const scored = ids.map((id) => score[model.id][id]).filter(Boolean)
    const times = ids.map((id) => results[model.id][id].ms)
    const leaks = ids.filter((id) => results[model.id][id].raw != null).length
    const bad = scored.filter((entry) => Math.min(entry.meaning, entry.pronouns_tone, entry.naturalness) <= 2).length
    console.log(`| ${model.id} | ${dir} | ${fixed(mean(scored.map((entry) => entry.meaning)))} | ${fixed(mean(scored.map((entry) => entry.pronouns_tone)))} | ${fixed(mean(scored.map((entry) => entry.naturalness)))} | ${fixed(mean(scored.map((entry) => total(entry) / 3)))} | ${bad}/${scored.length} | ${scored.filter((entry) => entry.meaning <= 2).length} | ${scored.filter((entry) => entry.pronouns_tone <= 2).length} | ${seconds(percentile(times, 0.5))} / ${seconds(percentile(times, 0.9))} | ${leaks}/${ids.length} |`)
  }
}

console.log('\n## Worst outputs per model (lowest 3 axes sum, top 3 each)\n')
for (const model of models) {
  console.log(`### ${model.id}\n`)
  const worst = cases.filter((item) => score[model.id][item.id])
    .sort((a, b) => total(score[model.id][a.id]) - total(score[model.id][b.id]))
    .slice(0, 3)
  for (const testCase of worst) {
    const entry = score[model.id][testCase.id]
    console.log(`- ${testCase.id} (${testCase.dir}) ${entry.meaning}/${entry.pronouns_tone}/${entry.naturalness}: ${JSON.stringify(testCase.text)} -> ${JSON.stringify(results[model.id][testCase.id].output)}. Judge: ${entry.worst_error}`)
  }
  console.log()
}

console.log('## Per case (meaning/pronouns/natural)\n')
console.log('| Case | ' + models.map((item) => item.id).join(' | ') + ' |')
console.log('|---|' + models.map(() => '---').join('|') + '|')
for (const testCase of cases) {
  console.log(`| ${testCase.id} | ` + models.map((item) => {
    const entry = score[item.id][testCase.id]
    return entry ? `${entry.meaning}/${entry.pronouns_tone}/${entry.naturalness}` : '-'
  }).join(' | ') + ' |')
}

// --spot E01,V05,...  prints Markdown blocks (source, context, every model's output with its scores).
const spotIndex = process.argv.indexOf('--spot')
if (spotIndex > 0) {
  for (const id of process.argv[spotIndex + 1].split(',')) {
    const testCase = cases.find((item) => item.id === id)
    console.log(`\n#### ${id} (${testCase.dir === 'en-vi' ? 'English → Vietnamese' : 'Vietnamese → English'})\n`)
    console.log(`- Context: ${testCase.context.length ? testCase.context.map((line) => '`' + line + '`').join(' ') : '(none)'}`)
    console.log(`- Source: \`${testCase.text}\``)
    console.log(`- Must get right: ${testCase.must}\n`)
    console.log('| Model | Output | Judge (meaning/pronouns/natural) | Judge, worst error |')
    console.log('|---|---|---|---|')
    for (const model of models) {
      const entry = score[model.id][id]
      const output = results[model.id][id].output.replace(/\n/g, ' ⏎ ').replace(/\|/g, '\\|')
      console.log(`| ${model.id} | ${output} | ${entry.meaning}/${entry.pronouns_tone}/${entry.naturalness} | ${entry.worst_error.replace(/\|/g, '\\|')} |`)
    }
  }
}
