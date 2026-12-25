// data/overload.json から、秒ごとの「送った数」と「時間内に成功した数」の線グラフ（SVG）を書き出す
// 使い方: node scripts/chart.ts data/overload.json ../figures/overload-goodput.svg
import { readFileSync, writeFileSync } from 'node:fs'

type Row = {
  condition: string
  series: { arrived: number[]; attempts: number[]; good: number[] }
}

const [dataFile, output] = process.argv.slice(2)
if (!dataFile || !output) {
  throw new Error('usage: node scripts/chart.ts <data.json> <chart.svg>')
}
const rows = JSON.parse(readFileSync(dataFile, 'utf8')) as Row[]

const PANELS = [
  { condition: 'noretry', title: '守りなし・やり直さない' },
  { condition: 'immediate', title: '守りなし・すぐやり直す' },
  { condition: 'backoff', title: '守りなし・間隔を空ける' },
  { condition: 'limit-immediate', title: '守りあり・すぐやり直す' },
  { condition: 'limit-backoff', title: '守りあり・間隔を空ける' },
]

const WIDTH = 800
const LEFT = 80
const PLOT = 680
const HEIGHT = 220

const text = (x: number, y: number, body: string, attrs = '') =>
  `<text x="${x}" y="${y}" font-size="24" fill="#111" ${attrs}>${body}</text>`

const shown = PANELS.map((panel) => {
  const row = rows.find((r) => r.condition === panel.condition)
  if (!row) throw new Error(`no data: ${panel.condition}`)
  return { ...panel, ...row.series }
})
const peak = Math.max(...shown.flatMap((p) => [...p.attempts, ...p.arrived]))
const max = Math.ceil(peak / 100) * 100

const STYLES = [
  {
    key: 'attempts',
    label: '送った数',
    stroke: '#c2410c',
    width: 4,
    dash: '3 6',
  },
  {
    key: 'arrived',
    label: '利用者の数',
    stroke: '#6b7280',
    width: 4,
    dash: '12 8',
  },
  { key: 'good', label: '時間内の成功', stroke: '#1e3a8a', width: 6, dash: '' },
] as const

const parts: string[] = []
let top = 100
let legendX = 40
for (const s of STYLES) {
  parts.push(
    `<line x1="${legendX}" x2="${legendX + 60}" y1="${top}" y2="${top}" stroke="${s.stroke}" stroke-width="${s.width}" stroke-dasharray="${s.dash}"/>`,
    text(legendX + 70, top + 8, s.label),
  )
  legendX += 250
}
top += 50

for (const panel of shown) {
  const seconds = panel.good.length
  const x = (s: number) => LEFT + (s / (seconds - 1)) * PLOT
  const bottom = top + 20 + HEIGHT
  const y = (v: number) => bottom - (v / max) * HEIGHT
  parts.push(
    text(40, top, panel.title, 'font-weight="700" style="font-size:28px"'),
    // 急増の間（10〜29秒目）を薄く塗る
    `<rect x="${x(10)}" y="${top + 20}" width="${x(30) - x(10)}" height="${HEIGHT}" fill="#f3f4f6"/>`,
  )
  for (const v of [0, max / 2, max]) {
    parts.push(
      `<line x1="${LEFT}" x2="${LEFT + PLOT}" y1="${y(v)}" y2="${y(v)}" stroke="#d1d5db"/>`,
      text(LEFT - 10, y(v) + 8, String(v), 'text-anchor="end"'),
    )
  }
  for (const s of STYLES) {
    const points = panel[s.key]
      .map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`)
      .join(' ')
    parts.push(
      `<polyline fill="none" stroke="${s.stroke}" stroke-width="${s.width}" stroke-dasharray="${s.dash}" points="${points}"/>`,
    )
  }
  for (const s of [0, 10, 30, 49]) {
    parts.push(
      text(x(s), bottom + 28, `${s === 49 ? 50 : s}秒`, 'text-anchor="middle"'),
    )
  }
  top = bottom + 80
}

writeFileSync(
  output,
  [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${top + 20}" viewBox="0 0 ${WIDTH} ${top + 20}" font-family="Hiragino Sans, Noto Sans JP, sans-serif">`,
    `<rect width="${WIDTH}" height="${top + 20}" fill="#fff"/>`,
    text(
      WIDTH / 2,
      50,
      '急に増えた間と、その後（1秒ごと）',
      'font-weight="700" text-anchor="middle" style="font-size:36px"',
    ),
    ...parts,
    text(
      40,
      top - 10,
      '灰色の帯が急増の20秒。3回の中央の値。手元の PC',
      'style="font-size:22px"',
    ),
    '</svg>',
  ].join('\n'),
)
console.log(`height ${top + 20}`)
