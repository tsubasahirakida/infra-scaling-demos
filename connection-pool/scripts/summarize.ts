// results/ の記録を、条件ごとにまとめる。
// 使い方: node scripts/summarize.ts data/pool.json
import { readFileSync, writeFileSync } from 'node:fs'

type Run = {
  requests: number
  failedRate: number
  p95: number
  dropped: number
}

const CONDITIONS = [
  '4x10-intx',
  '12x10-intx',
  '12x7-intx',
  '12x7-outside',
  '12x10-outside',
  '12x10-outside-bouncer',
  '12x10-intx-bouncer',
]
// アプリのログの文言と、数えるときの名前
const MESSAGES = {
  tooMany: 'sorry, too many clients already',
  reserved: 'remaining connection slots are reserved',
  poolTimeout: 'timeout exceeded when trying to connect',
  connectTimeout: 'Connection terminated due to connection timeout',
}

const median = (values: number[]) =>
  [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)] ?? 0
const round = (value: number) => Math.round(value * 10) / 10
const spread = (values: number[]) => ({
  median: round(median(values)),
  min: round(Math.min(...values)),
  max: round(Math.max(...values)),
})

function read(name: string) {
  const run = JSON.parse(readFileSync(`results/${name}.json`, 'utf8')) as Run
  // 1秒ごとの「全部｜実行中｜トランザクション中｜空き」
  const samples = readFileSync(`results/${name}.conn`, 'utf8')
    .split('\n')
    .map((line) => line.split('|').map(Number))
    .filter((columns) => columns.length === 4)
  const max = (pick: (s: number[]) => number) => Math.max(...samples.map(pick))
  const lines = readFileSync(`results/${name}.errors`, 'utf8').split('\n')
  const count = (message: string) =>
    lines
      .filter((line) => line.includes(message))
      .reduce((sum, line) => sum + parseInt(line.trim(), 10), 0)
  return {
    ...run,
    failedPercent: run.failedRate * 100,
    connections: max((s) => s[0] ?? 0),
    busy: max((s) => (s[1] ?? 0) + (s[2] ?? 0)),
    tooMany: count(MESSAGES.tooMany) + count(MESSAGES.reserved),
    poolTimeout: count(MESSAGES.poolTimeout),
    connectTimeout: count(MESSAGES.connectTimeout),
  }
}

const [output] = process.argv.slice(2)
if (!output) throw new Error('usage: node scripts/summarize.ts <output>')

const result = CONDITIONS.map((condition) => {
  const runs = [1, 2, 3].map((n) => read(`${condition}-${n}`))
  const pick = (key: keyof (typeof runs)[number]) =>
    spread(runs.map((r) => r[key]))
  return {
    condition,
    requests: pick('requests'),
    failedPercent: pick('failedPercent'),
    p95: pick('p95'),
    dropped: pick('dropped'),
    connections: pick('connections'),
    busy: pick('busy'),
    tooMany: pick('tooMany'),
    poolTimeout: pick('poolTimeout'),
    connectTimeout: pick('connectTimeout'),
  }
})

writeFileSync(output, `${JSON.stringify(result, null, 2)}\n`)
for (const r of result) {
  const show = (s: { median: number; min: number; max: number }) =>
    `${s.median} (${s.min}-${s.max})`
  console.log(
    [
      r.condition,
      `failed% ${show(r.failedPercent)}`,
      `p95 ${show(r.p95)}`,
      `conn ${show(r.connections)}`,
      `busy ${show(r.busy)}`,
      `tooMany ${show(r.tooMany)}`,
      `poolTimeout ${show(r.poolTimeout)}`,
      `connectTimeout ${show(r.connectTimeout)}`,
      `dropped ${show(r.dropped)}`,
    ].join('\t'),
  )
}
