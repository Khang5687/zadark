#!/usr/bin/env node
// Print the tables for docs/translate-quality.md from results/*.json and results/judge/*.json.
//   node tests/translate-quality/report.mjs
import { cases, models, results, score, mean, percentile, fixed, seconds, total, usd, usageSummary } from './stats.mjs'

if (process.argv.includes('--doc-table') || process.argv.includes('--cost')) {
  const mean3 = (model) => mean(cases.map((item) => score[model.id][item.id]).filter(Boolean).map((entry) => total(entry) / 3))
  const sorted = [...models].sort((a, b) => mean3(b) - mean3(a))
  if (process.argv.includes('--doc-table')) {
    console.log('| Model | Direction | Meaning | Pronouns/tone | Natural | Mean of 3 | Bad | Time (s) median / p90 | Tokens per message, median in / out | US$ per 1,000 messages (as tested) | US$ per 1,000 messages (10-line context) |')
    console.log('|---|---|---|---|---|---|---|---|---|---|---|')
    for (const model of sorted) {
      for (const [dir, label] of [['en-vi', 'EN→VI'], ['vi-en', 'VI→EN'], ['all', 'both']]) {
        const ids = cases.filter((item) => dir === 'all' || item.dir === dir).map((item) => item.id)
        const scored = ids.map((id) => score[model.id][id]).filter(Boolean)
        const times = ids.map((id) => results[model.id][id].ms)
        const bad = scored.filter((entry) => Math.min(entry.meaning, entry.pronouns_tone, entry.naturalness) <= 2).length
        const m3 = fixed(mean(scored.map((entry) => total(entry) / 3)))
        const summary = usageSummary(model)
        let tokens = ''
        let money = ''
        let moneyContext = ''
        if (dir === 'all') {
          if (model.kind === 'local') {
            tokens = 'n/a (local)'
            money = moneyContext = '$0 (own computer)'
          } else if (summary) {
            tokens = `${summary.medIn} / ${summary.medOut}`
            money = usd(summary.per1000)
            moneyContext = `${summary.contextMeasured ? '' : '~'}${usd(summary.withContext)}`
          } else tokens = money = moneyContext = 'not measured'
        }
        console.log(`| ${dir === 'en-vi' ? `**${model.short}**` : ''} | ${label} | ${fixed(mean(scored.map((entry) => entry.meaning)))} | ${fixed(mean(scored.map((entry) => entry.pronouns_tone)))} | ${fixed(mean(scored.map((entry) => entry.naturalness)))} | **${m3}** | ${bad}/${scored.length} | ${seconds(percentile(times, 0.5))} / ${seconds(percentile(times, 0.9))} | ${tokens} | ${money} | ${moneyContext} |`)
      }
    }
  }
  if (process.argv.includes('--cost')) {
    console.log('| Model | Price per 1M tokens (in / out) | Median tokens in / out | Same, as `omp` reports it (in) | Extra tokens in, 10-line context | US$ per 1,000 messages, as tested / with 10-line context | Price source |')
    console.log('|---|---|---|---|---|---|---|')
    for (const model of sorted.filter((item) => item.kind === 'omp')) {
      const summary = usageSummary(model)
      if (!summary) { console.log(`| ${model.short} | | not measured | | | | |`); continue }
      console.log(`| ${model.short} | $${model.price.input} / $${model.price.output} | ${summary.medIn} / ${summary.medOut} | ${summary.rawIn} | +${Math.round(summary.extraIn)}${summary.contextMeasured ? '' : ' (est.)'} | ${usd(summary.per1000)} / ${usd(summary.withContext)}${summary.contextMeasured ? '' : ' (est.)'} | ${model.price.source} |`)
    }
  }
  process.exit(0)
}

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
