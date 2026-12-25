// results/ の記録をまとめる。
// 使い方: node scripts/summarize.ts data/queue.json data/backlog.csv
import { readFileSync, writeFileSync } from 'node:fs'

type Run = {
  requests: number
  failedRate: number
  median: number
  p95: number
}

const ROUNDS = [1, 2, 3]
const middle = (values: number[]) =>
  [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)] ?? 0
const round = (value: number) => Math.round(value * 10) / 10
const spread = (values: number[]) => ({
  median: round(middle(values)),
  min: round(Math.min(...values)),
  max: round(Math.max(...values)),
})
const read = (file: string) => readFileSync(`results/${file}`, 'utf8')

const [output, csvOutput] = process.argv.slice(2)
if (!output || !csvOutput) {
  throw new Error('usage: node scripts/summarize.ts <output> <csv>')
}

// 同期とキューの応答時間と、負荷の直後に残っていた仕事
const api = ['sync', 'queue'].map((mail) => {
  const runs = ROUNDS.map((n) => {
    const run = JSON.parse(read(`${mail}-${n}.json`)) as Run
    const [waiting, oldest] = read(`${mail}-${n}.backlog`).split('|')
    return { ...run, waiting: Number(waiting), oldest: Number(oldest) }
  })
  const pick = (key: keyof (typeof runs)[number]) =>
    spread(runs.map((r) => r[key]))
  return {
    mail,
    requests: pick('requests'),
    failedRate: pick('failedRate'),
    median: pick('median'),
    p95: pick('p95'),
    waiting: pick('waiting'),
    oldest: pick('oldest'),
  }
})
writeFileSync(output, `${JSON.stringify(api, null, 2)}\n`)

// 滞留の時系列。負荷を始めた時刻からの秒数ごと
const series = ROUNDS.map((n) => {
  const start = Number(read(`backlog-${n}.start`))
  const rows = read(`backlog-${n}.watch`)
    .split('\n')
    .filter((line) => line !== '')
    .map((line) => line.split('|').map(Number))
  return new Map(
    rows.map(([time = 0, waiting = 0, oldest = 0, done = 0]) => [
      Math.floor(time - start),
      { waiting, oldest, done },
    ]),
  )
})

const lines = ['second,waiting,waiting_min,waiting_max,oldest_seconds,done']
for (let second = 0; second <= 80; second++) {
  const rows = series.flatMap((s) => s.get(second) ?? [])
  if (rows.length === 0) continue
  const waiting = spread(rows.map((r) => r.waiting))
  lines.push(
    [
      second,
      waiting.median,
      waiting.min,
      waiting.max,
      round(middle(rows.map((r) => r.oldest))),
      middle(rows.map((r) => r.done)),
    ].join(','),
  )
}
writeFileSync(csvOutput, `${lines.join('\n')}\n`)

for (const r of api) console.log(JSON.stringify(r))
console.log(lines.filter((_, i) => i % 5 === 1).join('\n'))
