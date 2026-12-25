// results/ の秒ごとの記録を、条件ごとにまとめる
// 使い方: node scripts/summarize.ts data/overload.json
import { readFileSync, writeFileSync } from 'node:fs'

type Run = {
  base: number
  spike: number
  arrived: number[]
  attempts: number[]
  good: number[]
  dropped: number
}

const CONDITIONS = [
  'noretry',
  'immediate',
  'backoff',
  'limit-immediate',
  'limit-backoff',
]
// 急増は 10〜29秒目。その後は30秒目から
const SPIKE_START = 10
const SPIKE_END = 30

const median = (values: number[]) =>
  [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)] ?? 0
const round = (value: number) => Math.round(value * 10) / 10
const mean = (values: number[]) =>
  values.reduce((a, b) => a + b, 0) / values.length
const spread = (values: number[]) => ({
  median: round(median(values)),
  min: round(Math.min(...values)),
  max: round(Math.max(...values)),
})

// 急増が終わってから、5秒間の成功がふだんの9割に戻るまでの秒数。戻らなければ -1
function recovery({ good, base }: Run): number {
  for (let t = SPIKE_END; t + 5 <= good.length; t++) {
    if (mean(good.slice(t, t + 5)) >= base * 0.9) return t - SPIKE_END
  }
  return -1
}

const [output] = process.argv.slice(2)
if (!output) throw new Error('usage: node scripts/summarize.ts <output>')

const result = CONDITIONS.map((condition) => {
  const runs = [1, 2, 3].map(
    (n) =>
      JSON.parse(readFileSync(`results/${condition}-${n}.json`, 'utf8')) as Run,
  )
  const perSecond = (key: 'arrived' | 'attempts' | 'good') =>
    runs[0]?.[key].map((_, s) => median(runs.map((r) => r[key][s] ?? 0))) ?? []
  return {
    condition,
    base: runs[0]?.base,
    spike: runs[0]?.spike,
    // 1秒あたりの数（急増の間、急増の後の最後の10秒）
    duringGood: spread(
      runs.map((r) => mean(r.good.slice(SPIKE_START, SPIKE_END))),
    ),
    lastGood: spread(runs.map((r) => mean(r.good.slice(-10)))),
    peakAttempts: spread(runs.map((r) => Math.max(...r.attempts))),
    recoverySeconds: runs.map(recovery),
    dropped: spread(runs.map((r) => r.dropped)),
    series: {
      arrived: perSecond('arrived'),
      attempts: perSecond('attempts'),
      good: perSecond('good'),
    },
  }
})

writeFileSync(output, `${JSON.stringify(result)}\n`)
// 中央の値では見えない回があるので、回ごとの1秒ごとの記録も残す
const all = Object.fromEntries(
  CONDITIONS.flatMap((condition) =>
    [1, 2, 3].map((n) => [
      `${condition}-${n}`,
      JSON.parse(readFileSync(`results/${condition}-${n}.json`, 'utf8')) as Run,
    ]),
  ),
)
writeFileSync(output.replace('.json', '-runs.json'), `${JSON.stringify(all)}\n`)
for (const r of result) {
  console.log(JSON.stringify({ ...r, series: undefined }))
}
