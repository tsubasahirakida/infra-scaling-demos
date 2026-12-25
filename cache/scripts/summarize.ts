// results/ の記録を、条件ごとにまとめる。
// 使い方: node scripts/summarize.ts data/cache.json data/timeline.json
import { readFileSync, writeFileSync } from 'node:fs'

type Run = {
  requests: number
  failedRate: number
  p95: number
  dropped: number
}
type Point = {
  type: string
  metric: string
  data: { time: string; value: number; tags: Record<string, string> }
}

const CONDITIONS = [
  'ranking-off',
  'ranking-on',
  'ranking-coalesce',
  'ranking-on-down',
  'ranking-coalesce-down',
  'list-off',
  'list-on',
  'list-off-2000',
  'list-on-2000',
]
const ROUNDS = [1, 2, 3]

const median = (values: number[]) =>
  [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)] ?? 0
const round = (value: number) => Math.round(value * 100) / 100
const spread = (values: number[]) => ({
  median: round(median(values)),
  min: round(Math.min(...values)),
  max: round(Math.max(...values)),
})

// 温める分（scenario=warmup）を除いた、リクエストの記録
function points(name: string) {
  return readFileSync(`results/${name}.points`, 'utf8')
    .split('\n')
    .filter((line) => line !== '')
    .map((line) => JSON.parse(line) as Point)
    .filter(
      (p) =>
        p.type === 'Point' &&
        p.metric === 'http_req_duration' &&
        p.data.tags.scenario === 'load',
    )
    .map((p) => ({
      end: Date.parse(p.data.time),
      ms: p.data.value,
      ok: p.data.tags.expected_response === 'true',
    }))
}

// アプリが「集計を始めた」時刻
const queryTimes = (name: string) =>
  readFileSync(`results/${name}.log`, 'utf8')
    .split('\n')
    .filter((line) => line.endsWith(' ranking query'))
    .map((line) => Date.parse(line.split(' ')[0] ?? ''))

function read(name: string) {
  const run = JSON.parse(readFileSync(`results/${name}.json`, 'utf8')) as Run
  const requests = points(name)
  const start = Math.min(...requests.map((r) => r.end - r.ms))
  // 負荷をかけた50秒の間に始めた集計
  const times = queryTimes(name).filter((t) => t >= start && t < start + 50_000)
  // 2秒以上あいたら、次の「期限切れ」のまとまりとみなす
  const bursts: number[] = []
  times.forEach((t, i) => {
    if (i === 0 || t - (times[i - 1] ?? 0) > 2000) bursts.push(1)
    else bursts[bursts.length - 1] = (bursts.at(-1) ?? 0) + 1
  })
  const calls = readFileSync(`results/${name}.calls`, 'utf8')
    .split('\n')
    .map((line) => line.split('|'))
    .find(
      (columns) =>
        columns[0] === (name.startsWith('list') ? 'list' : 'ranking'),
    )
  const stats = readFileSync(`results/${name}.stats`, 'utf8')
  const stat = (key: string) =>
    Number(new RegExp(`${key}:(\\d+)`).exec(stats)?.[1] ?? 0)
  const hits = stat('keyspace_hits')
  const lookups = hits + stat('keyspace_misses')
  // p99 と最大は、成功したリクエストの記録から求める（順位の間は線形補間）
  const sorted = requests
    .filter((r) => r.ok)
    .map((r) => r.ms)
    .sort((a, b) => a - b)
  const percentile = (p: number) => {
    const position = (p * (sorted.length - 1)) / 100
    const low = sorted[Math.floor(position)] ?? 0
    const high = sorted[Math.ceil(position)] ?? 0
    return low + (high - low) * (position - Math.floor(position))
  }
  return {
    ...run,
    p99: percentile(99),
    max: percentile(100),
    failedPercent: run.failedRate * 100,
    queries: times.length,
    bursts: bursts.length,
    largestBurst: Math.max(0, ...bursts),
    dbCalls: Number(calls?.[1] ?? 0),
    dbMeanMs: Number(calls?.[2] ?? 0),
    hitPercent: lookups === 0 ? 0 : (hits / lookups) * 100,
  }
}

const [output, timelineOutput] = process.argv.slice(2)
if (!output || !timelineOutput) {
  throw new Error('usage: node scripts/summarize.ts <output> <timeline>')
}

const result = CONDITIONS.map((condition) => {
  const runs = ROUNDS.map((n) => read(`${condition}-${n}`))
  const pick = (key: keyof (typeof runs)[number]) =>
    spread(runs.map((r) => r[key]))
  return {
    condition,
    requests: pick('requests'),
    failedPercent: pick('failedPercent'),
    p95: pick('p95'),
    p99: pick('p99'),
    max: pick('max'),
    dropped: pick('dropped'),
    queries: pick('queries'),
    bursts: pick('bursts'),
    largestBurst: pick('largestBurst'),
    dbCalls: pick('dbCalls'),
    dbMeanMs: pick('dbMeanMs'),
    hitPercent: pick('hitPercent'),
  }
})
writeFileSync(output, `${JSON.stringify(result, null, 2)}\n`)

// 1回目の、1秒ごとの「一番遅かった応答」と「始めた集計の数」
const timeline = ['ranking-on', 'ranking-coalesce'].map((condition) => {
  const name = `${condition}-1`
  const requests = points(name)
  const start = Math.min(...requests.map((r) => r.end - r.ms))
  const times = queryTimes(name)
  const seconds = Array.from({ length: 50 }, (_, i) => {
    const inSecond = (t: number) =>
      t >= start + i * 1000 && t < start + (i + 1) * 1000
    // 応答時間は、送った時刻の秒に入れる
    const sent = requests.filter((r) => inSecond(r.end - r.ms))
    return {
      second: i,
      maxMs: Math.round(Math.max(0, ...sent.map((r) => r.ms))),
      queries: times.filter(inSecond).length,
    }
  })
  return { condition, seconds }
})
writeFileSync(timelineOutput, `${JSON.stringify(timeline)}\n`)

for (const r of result) {
  const show = (s: { median: number; min: number; max: number }) =>
    `${s.median} (${s.min}-${s.max})`
  console.log(
    [
      r.condition,
      `p95 ${show(r.p95)}`,
      `p99 ${show(r.p99)}`,
      `max ${show(r.max)}`,
      `failed% ${show(r.failedPercent)}`,
      `dropped ${show(r.dropped)}`,
      `queries ${show(r.queries)}`,
      `bursts ${show(r.bursts)}`,
      `largest ${show(r.largestBurst)}`,
      `dbCalls ${show(r.dbCalls)}`,
      `hit% ${show(r.hitPercent)}`,
    ].join('\t'),
  )
}
