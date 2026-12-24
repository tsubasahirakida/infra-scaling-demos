// data/limit.json から、グラフの SVG を書き出す。
// 使い方: node scripts/chart.ts data/limit.json ../figures/load-test-with-k6-limit.svg
import { readFileSync, writeFileSync } from 'node:fs'

type Spread = { median: number; min: number; max: number }
type Data = { steps: { rate: number; returned: Spread; p95: Spread }[] }

const [input, output] = process.argv.slice(2)
if (!input || !output) {
  throw new Error('usage: node scripts/chart.ts <data.json> <chart.svg>')
}
const { steps } = JSON.parse(readFileSync(input, 'utf8')) as Data

const WIDTH = 800
const LEFT = 130
const RIGHT = 770
// 横軸は、届けた件数に比例した間隔にする
const firstRate = steps[0]?.rate ?? 0
const lastRate = steps.at(-1)?.rate ?? 1
const x = (i: number) =>
  LEFT +
  30 +
  (((steps[i]?.rate ?? 0) - firstRate) * (RIGHT - LEFT - 60)) /
    (lastRate - firstRate)

const text = (tx: number, ty: number, body: string, attrs = '') =>
  `<text x="${tx}" y="${ty}" font-size="28" fill="#111" text-anchor="middle" ${attrs}>${body}</text>`

const line = (points: [number, number][], attrs: string) =>
  `<polyline points="${points.map((p) => p.join(',')).join(' ')}" fill="none" ${attrs}/>`

// 1枚分の枠、目盛り、中央の値の折れ線、最小から最大の縦線を描く
function panel(
  title: string,
  top: number,
  ticks: number[],
  y: (value: number) => number,
  values: Spread[],
): string {
  const parts = [
    text(
      LEFT - 90,
      top - 25,
      title,
      'font-weight="700" style="text-anchor:start"',
    ),
  ]
  for (const tick of ticks) {
    parts.push(
      `<line x1="${LEFT}" x2="${RIGHT}" y1="${y(tick)}" y2="${y(tick)}" stroke="#d1d5db" stroke-width="2"/>`,
      text(
        LEFT - 12,
        y(tick) + 9,
        tick.toLocaleString('en-US'),
        'style="text-anchor:end"',
      ),
    )
  }
  steps.forEach((s, i) => {
    parts.push(text(x(i), y(ticks[0] ?? 0) + 38, String(s.rate)))
  })
  values.forEach((v, i) => {
    parts.push(
      `<line x1="${x(i)}" x2="${x(i)}" y1="${y(v.max)}" y2="${y(v.min)}" stroke="#1e3a8a" stroke-width="3"/>`,
      `<line x1="${x(i) - 9}" x2="${x(i) + 9}" y1="${y(v.max)}" y2="${y(v.max)}" stroke="#1e3a8a" stroke-width="3"/>`,
      `<line x1="${x(i) - 9}" x2="${x(i) + 9}" y1="${y(v.min)}" y2="${y(v.min)}" stroke="#1e3a8a" stroke-width="3"/>`,
      `<circle cx="${x(i)}" cy="${y(v.median)}" r="8" fill="#1e3a8a"/>`,
    )
  })
  parts.push(
    line(
      values.map((v, i) => [x(i), y(v.median)]),
      'stroke="#1e3a8a" stroke-width="5"',
    ),
  )
  return parts.join('\n')
}

const H = 360
const top1 = 170
const top2 = 680
const max1 = Math.max(...steps.map((s) => s.rate))
const y1 = (v: number) => top1 + H - (v / max1) * H
const LOG_MIN = Math.log10(10)
const LOG_MAX = Math.log10(10000)
const y2 = (v: number) =>
  top2 + H - ((Math.log10(Math.max(v, 10)) - LOG_MIN) / (LOG_MAX - LOG_MIN)) * H

const svg = [
  `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="1140" viewBox="0 0 ${WIDTH} 1140" font-family="Hiragino Sans, Noto Sans JP, sans-serif">`,
  `<rect width="${WIDTH}" height="1140" fill="#fff"/>`,
  text(
    WIDTH / 2,
    50,
    '商品一覧の限界（直す前）',
    'font-weight="700" style="font-size:36px"',
  ),
  text(
    WIDTH / 2,
    92,
    '点は3回の中央の値、縦の線は最小から最大',
    'style="font-size:26px"',
  ),
  panel(
    '返した量（req/s）',
    top1,
    [0, 20, 40, 60, 80],
    y1,
    steps.map((s) => s.returned),
  ),
  line(
    steps.map((s, i) => [x(i), y1(s.rate)]),
    'stroke="#6b7280" stroke-width="3" stroke-dasharray="10 8"',
  ),
  text(
    LEFT + 20,
    y1(72),
    '破線：届けた量と同じ',
    'style="font-size:26px;text-anchor:start"',
  ),
  panel(
    'p95（ミリ秒、対数の目盛り）',
    top2,
    [10, 100, 1000, 10000],
    y2,
    steps.map((s) => s.p95),
  ),
  `<line x1="${LEFT}" x2="${RIGHT}" y1="${y2(300)}" y2="${y2(300)}" stroke="#b91c1c" stroke-width="4" stroke-dasharray="14 8"/>`,
  text(
    LEFT + 10,
    y2(300) - 12,
    '目標 300ms',
    'font-weight="700" style="text-anchor:start;fill:#b91c1c"',
  ),
  text(WIDTH / 2, top2 + H + 82, '毎秒届けた件数（req/s）'),
  '</svg>',
].join('\n')

writeFileSync(output, svg)
