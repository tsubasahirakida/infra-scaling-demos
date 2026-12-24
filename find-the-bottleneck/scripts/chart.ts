// 記録した CPU % を、上限に対する割合にして集計し、棒グラフの SVG を書き出す。
// 使い方: node scripts/chart.ts results data/cpu.json ../figures/find-the-bottleneck-cpu.svg
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'

const [dir, dataFile, output] = process.argv.slice(2)
if (!dir || !dataFile || !output) {
  throw new Error('usage: node scripts/chart.ts <dir> <data.json> <chart.svg>')
}

// compose.yaml で付けた CPU の上限。docker stats の 100% は1コア分
const LIMITS = { app: 0.5, db: 1.0 } as const

const median = (values: number[]) => {
  const sorted = [...values].sort((a, b) => a - b)
  const mid = (sorted.length - 1) / 2
  return ((sorted[Math.floor(mid)] ?? 0) + (sorted[Math.ceil(mid)] ?? 0)) / 2
}

// 1回分の記録（10行ずつ）の中央の値を、上限に対する % にする
function readRun(file: string, service: keyof typeof LIMITS): number {
  const values = readFileSync(`${dir}/${file}`, 'utf8')
    .split('\n')
    .filter((line) => line.includes(`-${service}-`))
    .map((line) => Number(line.split(',')[1]?.replace('%', '')))
  return median(values) / LIMITS[service]
}

const cases = [
  { key: 'list', label: '商品一覧' },
  { key: 'similar', label: '似た商品' },
].map(({ key, label }) => {
  const files = readdirSync(dir).filter((f) =>
    new RegExp(`^cpu-${key}-\\d+\\.csv$`).test(f),
  )
  const bar = (service: keyof typeof LIMITS) => {
    const runs = files.map((f) => readRun(f, service))
    return {
      median: Math.round(median(runs)),
      min: Math.round(Math.min(...runs)),
      max: Math.round(Math.max(...runs)),
    }
  }
  return { key, label, runs: files.length, app: bar('app'), db: bar('db') }
})

writeFileSync(dataFile, JSON.stringify(cases, null, 2))
console.log(JSON.stringify(cases))

const WIDTH = 800
const HEIGHT = 720
const BASE = 590
const SCALE = 3.6 // 1% あたりの高さ
const y = (v: number) => BASE - v * SCALE

const text = (tx: number, ty: number, body: string, attrs = '') =>
  `<text x="${tx}" y="${ty}" font-size="28" fill="#111" text-anchor="middle" ${attrs}>${body}</text>`

const parts = [
  `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}" font-family="Hiragino Sans, Noto Sans JP, sans-serif">`,
  `<defs><pattern id="h" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="14" height="14" fill="#fed7aa"/><rect width="6" height="14" fill="#c2410c"/></pattern></defs>`,
  `<rect width="${WIDTH}" height="${HEIGHT}" fill="#fff"/>`,
  text(
    WIDTH / 2,
    48,
    'CPU の使用率（上限に対する割合）',
    'font-weight="700" style="font-size:36px"',
  ),
  `<rect x="200" y="78" width="34" height="34" fill="#1e3a8a"/>`,
  text(244, 106, 'アプリ（上限0.5）', 'style="text-anchor:start"'),
  `<rect x="510" y="78" width="34" height="34" fill="url(#h)"/>`,
  text(554, 106, 'DB（上限1.0）', 'style="text-anchor:start"'),
]
for (const tick of [0, 25, 50, 75, 100]) {
  parts.push(
    `<line x1="110" x2="770" y1="${y(tick)}" y2="${y(tick)}" stroke="#d1d5db" stroke-width="2"/>`,
    text(98, y(tick) + 9, `${tick}%`, 'style="text-anchor:end"'),
  )
}
cases.forEach((c, i) => {
  const center = 260 + i * 340
  const bars = [
    { x: center - 110, value: c.app, fill: '#1e3a8a', name: 'アプリ' },
    { x: center + 10, value: c.db, fill: 'url(#h)', name: 'DB' },
  ]
  for (const b of bars) {
    parts.push(
      `<rect x="${b.x}" y="${y(b.value.median)}" width="100" height="${b.value.median * SCALE}" fill="${b.fill}"/>`,
      text(
        b.x + 50,
        y(b.value.median) - 12,
        `${b.value.median}%`,
        'font-weight="700"',
      ),
      text(b.x + 50, BASE + 36, b.name),
    )
  }
  parts.push(text(center, BASE + 86, c.label, 'font-weight="700"'))
})
parts.push('</svg>')

writeFileSync(output, parts.join('\n'))
