// data/capacity.json から、毎秒返せた件数の棒グラフ（SVG）を書き出す。
// 使い方: node scripts/chart.ts data/capacity.json ../figures/scale-up-cpu-and-processes.svg
import { readFileSync, writeFileSync } from 'node:fs'

type Spread = { median: number; min: number; max: number }
type Row = { condition: string; returned: Spread }

const [dataFile, output] = process.argv.slice(2)
if (!dataFile || !output) {
  throw new Error('usage: node scripts/chart.ts <data.json> <chart.svg>')
}
const rows = JSON.parse(readFileSync(dataFile, 'utf8')) as Row[]

const panels = [
  {
    title: '似た商品（アプリの CPU を使う）',
    max: 400,
    bars: [
      ['similar-cpu0.5-p1', 'CPU 0.5・1プロセス'],
      ['similar-cpu1.0-p1', 'CPU 1.0・1プロセス'],
      ['similar-cpu2.0-p1', 'CPU 2.0・1プロセス'],
      ['similar-cpu2.0-p2', 'CPU 2.0・2プロセス'],
    ],
  },
  {
    title: '商品一覧（DB も使う）',
    max: 6000,
    bars: [
      ['list-cpu0.5-p1', 'CPU 0.5・1プロセス'],
      ['list-cpu1.0-p1', 'CPU 1.0・1プロセス'],
      ['list-cpu2.0-p2', 'CPU 2.0・2プロセス'],
    ],
  },
] as const

const WIDTH = 800
const LEFT = 40
const FULL = 560 // 一番長い棒の幅

const text = (x: number, y: number, body: string, attrs = '') =>
  `<text x="${x}" y="${y}" font-size="28" fill="#111" ${attrs}>${body}</text>`

const parts: string[] = []
let top = 130
for (const panel of panels) {
  parts.push(text(LEFT, top, panel.title, 'font-weight="700"'))
  top += 20
  for (const [condition, label] of panel.bars) {
    const row = rows.find((r) => r.condition === condition)
    if (!row) throw new Error(`no data: ${condition}`)
    const { median, min, max } = row.returned
    const x = (v: number) => LEFT + (v / panel.max) * FULL
    // プロセスが2つの棒は、斜線にする（色だけで区別しない）
    const fill = condition.endsWith('p2') ? 'url(#h)' : '#1e3a8a'
    parts.push(
      text(LEFT, top + 32, label),
      `<rect x="${LEFT}" y="${top + 44}" width="${x(median) - LEFT}" height="40" fill="${fill}"/>`,
      `<line x1="${x(min)}" x2="${x(max)}" y1="${top + 64}" y2="${top + 64}" stroke="#111" stroke-width="5"/>`,
      text(
        x(max) + 14,
        top + 74,
        Math.round(median).toLocaleString('en-US'),
        'font-weight="700"',
      ),
    )
    top += 100
  }
  top += 70
}
const HEIGHT = top + 20

writeFileSync(
  output,
  [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}" font-family="Hiragino Sans, Noto Sans JP, sans-serif">`,
    `<defs><pattern id="h" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="14" height="14" fill="#fed7aa"/><rect width="6" height="14" fill="#c2410c"/></pattern></defs>`,
    `<rect width="${WIDTH}" height="${HEIGHT}" fill="#fff"/>`,
    text(
      WIDTH / 2,
      56,
      '毎秒返せた件数（req/s）',
      'font-weight="700" text-anchor="middle" style="font-size:36px"',
    ),
    ...parts,
    text(
      LEFT,
      top - 20,
      '中央の値。棒の先の黒い線は3回の最小〜最大',
      'style="font-size:24px"',
    ),
    '</svg>',
  ].join('\n'),
)
console.log(`height ${HEIGHT}`)
