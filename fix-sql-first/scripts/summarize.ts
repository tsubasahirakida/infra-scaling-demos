// k6 の --out json の結果から、段ごとの値を集計する。
// 使い方: node scripts/summarize.ts data/limit.json results/limit-*.json
import { createReadStream, writeFileSync } from 'node:fs'
import { createInterface } from 'node:readline'

const STEPS = (process.env.STEPS ?? '10,20,30,40,50,60,80')
  .split(',')
  .map(Number)
const STEP_MS = Number(process.env.STEP_SECONDS ?? 8) * 1000

type Point = {
  type: string
  metric: string
  data: { time: string; value: number; tags: Record<string, string> }
}
type Request = {
  end: number
  ms: number
  ok: boolean
  step: number
}
type Step = {
  rate: number
  returned: number
  p95: number
  failed: number
  dropped: number
}

// k6 と同じく、順位の間を線形補間する
function percentile(values: number[], p: number): number {
  const sorted = [...values].sort((a, b) => a - b)
  const position = (p * (sorted.length - 1)) / 100
  const low = sorted[Math.floor(position)] ?? 0
  const high = sorted[Math.ceil(position)] ?? 0
  return low + (high - low) * (position - Math.floor(position))
}

async function readRun(file: string): Promise<Step[]> {
  const requests: Request[] = []
  const dropped: number[] = []
  for await (const line of createInterface({ input: createReadStream(file) })) {
    const { type, metric, data } = JSON.parse(line) as Point
    if (type !== 'Point' || data.tags.scenario !== 'limit') continue
    if (metric === 'dropped_iterations') dropped.push(Date.parse(data.time))
    if (metric !== 'http_req_duration') continue
    requests.push({
      end: Date.parse(data.time),
      ms: data.value,
      ok: data.tags.expected_response === 'true',
      step: Number(data.tags.step),
    })
  }
  const start = requests.reduce(
    (min, r) => Math.min(min, r.end - r.ms),
    Infinity,
  )
  return STEPS.map((rate, i) => {
    const inWindow = (time: number) =>
      time >= start + i * STEP_MS && time < start + (i + 1) * STEP_MS
    const sent = requests.filter((r) => r.step === rate)
    return {
      rate,
      // 返した量は、この段の間に返り終えた成功の数
      returned:
        requests.filter((r) => r.ok && inWindow(r.end)).length /
        (STEP_MS / 1000),
      // 応答時間は、この段で送って成功したリクエストだけで見る
      p95: percentile(
        sent.filter((r) => r.ok).map((r) => r.ms),
        95,
      ),
      failed: sent.filter((r) => !r.ok).length,
      dropped: dropped.filter(inWindow).length,
    }
  })
}

const [output, ...inputs] = process.argv.slice(2)
if (!output || inputs.length === 0) {
  throw new Error('usage: node scripts/summarize.ts <output> <input...>')
}

const runs: Step[][] = []
for (const input of inputs) runs.push(await readRun(input))

const median = (values: number[]) => percentile(values, 50)
const round = (value: number) => Math.round(value * 10) / 10

// 段ごとに、3回の中央の値と、最小・最大を残す
const steps = STEPS.map((rate, i) => {
  const pick = (key: keyof Step) => runs.map((run) => run[i]?.[key] ?? 0)
  const spread = (key: keyof Step) => ({
    median: round(median(pick(key))),
    min: round(Math.min(...pick(key))),
    max: round(Math.max(...pick(key))),
  })
  return {
    rate,
    returned: spread('returned'),
    p95: spread('p95'),
    failed: spread('failed'),
    dropped: spread('dropped'),
  }
})

writeFileSync(output, JSON.stringify({ runs: runs.length, steps }, null, 2))
for (const s of steps) {
  console.log(
    `${s.rate}\treturned ${s.returned.median} (${s.returned.min}-${s.returned.max})\tp95 ${s.p95.median}ms (${s.p95.min}-${s.p95.max})\tfailed ${s.failed.median}\tdropped ${s.dropped.median}`,
  )
}
