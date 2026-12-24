// results/ の1回ごとの記録を、条件ごとに中央・最小・最大にまとめる。
// 使い方: node scripts/capacity.ts data/capacity.json
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'

type Run = { returnedPerSecond: number; failedRate: number }

const median = (values: number[]) =>
  [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)] ?? 0
const round = (value: number) => Math.round(value * 100) / 100
const spread = (values: number[]) => ({
  median: round(median(values)),
  min: round(Math.min(...values)),
  max: round(Math.max(...values)),
})

const [output] = process.argv.slice(2)
if (!output) throw new Error('usage: node scripts/capacity.ts <output>')

const groups = new Map<string, string[]>()
for (const file of readdirSync('results').sort()) {
  const match = /^(\w+-cpu[\d.]+-p\d+)-\d+\.json$/.exec(file)
  if (!match?.[1]) continue
  const name = file.replace(/\.json$/, '')
  groups.set(match[1], [...(groups.get(match[1]) ?? []), name])
}

// docker stats の記録から、名前の一部が合う行の CPU % を読む
function cpu(name: string, part: string): number {
  return readFileSync(`results/${name}.cpu`, 'utf8')
    .split('\n')
    .filter((line) => line.includes(part))
    .reduce((sum, line) => sum + parseFloat(line.split(',')[1] ?? '0'), 0)
}

const result = [...groups].map(([condition, names]) => {
  const runs = names.map(
    (name) => JSON.parse(readFileSync(`results/${name}.json`, 'utf8')) as Run,
  )
  return {
    condition,
    runs: runs.length,
    returned: spread(runs.map((r) => r.returnedPerSecond)),
    failedPercent: spread(runs.map((r) => r.failedRate * 100)),
    appCpu: spread(names.map((name) => cpu(name, '-app-'))),
    dbCpu: spread(names.map((name) => cpu(name, '-db-'))),
  }
})

writeFileSync(output, `${JSON.stringify(result, null, 2)}\n`)
for (const r of result) {
  console.log(
    `${r.condition}\treturned ${r.returned.median} (${r.returned.min}-${r.returned.max})\tfailed ${r.failedPercent.median}%\tapp ${r.appCpu.median}%\tdb ${r.dbCpu.median}%`,
  )
}
