// data/before.json と data/after.json を重ねたグラフの SVG を書き出す。
// 使い方: node scripts/chart.ts data/before.json data/after.json ../figures/fix-sql-first-before-after.svg
import { readFileSync, writeFileSync } from 'node:fs'

type Spread = { median: number; min: number; max: number }
type Step = { rate: number; returned: Spread; p95: Spread }

const [beforeFile, afterFile, output] = process.argv.slice(2)
if (!beforeFile || !afterFile || !output) {
  throw new Error('usage: node scripts/chart.ts <before> <after> <chart.svg>')
}
const read = (file: string) =>
  (JSON.parse(readFileSync(file, 'utf8')) as { steps: Step[] }).steps
const before = read(beforeFile)
const after = read(afterFile)

const WIDTH = 800
const HEIGHT = 1180
const LEFT = 130
const RIGHT = 770
const x = (i: number) =>
  LEFT + 25 + (i * (RIGHT - LEFT - 50)) / (before.length - 1)

const text = (tx: number, ty: number, body: string, attrs = '') =>
  `<text x="${tx}" y="${ty}" font-size="28" fill="#111" text-anchor="middle" ${attrs}>${body}</text>`

// 直す前は破線と四角、直した後は実線と丸。色がなくても見分けられる
const series = [
  { steps: before, color: '#c2410c', dash: '14 9', square: true },
  { steps: after, color: '#1e3a8a', dash: 'none', square: false },
]

const marker = (cx: number, cy: number, color: string, square: boolean) =>
  square
    ? `<rect x="${cx - 9}" y="${cy - 9}" width="18" height="18" fill="${color}"/>`
    : `<circle cx="${cx}" cy="${cy}" r="10" fill="${color}"/>`

function panel(
  title: string,
  top: number,
  ticks: number[],
  y: (value: number) => number,
  key: 'returned' | 'p95',
): string {
  const parts = [
    text(20, top - 25, title, 'font-weight="700" style="text-anchor:start"'),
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
  before.forEach((s, i) => {
    parts.push(
      text(
        x(i),
        y(ticks[0] ?? 0) + 38,
        String(s.rate),
        'style="font-size:23px"',
      ),
    )
  })
  for (const { steps, color, dash, square } of series) {
    const points = steps.map((s, i) => `${x(i)},${y(s[key].median)}`)
    parts.push(
      `<polyline points="${points.join(' ')}" fill="none" stroke="${color}" stroke-width="5" stroke-dasharray="${dash}"/>`,
    )
    steps.forEach((s, i) => {
      parts.push(
        `<line x1="${x(i)}" x2="${x(i)}" y1="${y(s[key].max)}" y2="${y(s[key].min)}" stroke="${color}" stroke-width="3"/>`,
        marker(x(i), y(s[key].median), color, square),
      )
    })
  }
  return parts.join('\n')
}

const H = 360
const top1 = 220
const top2 = 730
const log = (v: number, min: number, max: number) =>
  (Math.log10(Math.max(v, min)) - Math.log10(min)) /
  (Math.log10(max) - Math.log10(min))
const y1 = (v: number) => top1 + H - log(v, 10, 10000) * H
const y2 = (v: number) => top2 + H - log(v, 1, 10000) * H

const svg = [
  `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}" font-family="Hiragino Sans, Noto Sans JP, sans-serif">`,
  `<rect width="${WIDTH}" height="${HEIGHT}" fill="#fff"/>`,
  text(
    WIDTH / 2,
    50,
    'インデックスを付ける前と後',
    'font-weight="700" style="font-size:36px"',
  ),
  `<line x1="150" x2="230" y1="104" y2="104" stroke="#c2410c" stroke-width="5" stroke-dasharray="14 9"/>`,
  marker(190, 104, '#c2410c', true),
  text(245, 114, '直す前', 'style="text-anchor:start"'),
  `<line x1="460" x2="540" y1="104" y2="104" stroke="#1e3a8a" stroke-width="5"/>`,
  marker(500, 104, '#1e3a8a', false),
  text(555, 114, '直した後', 'style="text-anchor:start"'),
  panel(
    '返した量（req/s、対数の目盛り）',
    top1,
    [10, 100, 1000, 10000],
    y1,
    'returned',
  ),
  panel(
    'p95（ミリ秒、対数の目盛り）',
    top2,
    [1, 10, 100, 1000, 10000],
    y2,
    'p95',
  ),
  `<line x1="${LEFT}" x2="${RIGHT}" y1="${y2(300)}" y2="${y2(300)}" stroke="#b91c1c" stroke-width="4" stroke-dasharray="4 6"/>`,
  text(
    RIGHT,
    y2(300) + 30,
    '目標 300ms',
    'font-weight="700" style="text-anchor:end;fill:#b91c1c"',
  ),
  text(WIDTH / 2, top2 + H + 82, '毎秒届けた件数（req/s）'),
  '</svg>',
].join('\n')

writeFileSync(output, svg)
