// data/ranking.json から、返せた量と p95 の棒グラフ（SVG）を書き出す
// 使い方: node scripts/chart.ts data/ranking.json ../figures/read-replica-throughput.svg
import { readFileSync, writeFileSync } from 'node:fs'

type Spread = { median: number; min: number; max: number }
type Row = { condition: string; perSecond: Spread; p95: Spread }

const [dataFile, output] = process.argv.slice(2)
if (!dataFile || !output) {
  throw new Error('usage: node scripts/chart.ts <data.json> <chart.svg>')
}
const rows = JSON.parse(readFileSync(dataFile, 'utf8')) as Row[]

const WIDTH = 800
const LEFT = 40
const FULL = 520

const text = (x: number, y: number, body: string, attrs = '') =>
  `<text x="${x}" y="${y}" font-size="28" fill="#111" ${attrs}>${body}</text>`

const parts: string[] = []
let top = 130

function panel(
  title: string,
  bars: { label: string; condition: string; fill: string }[],
  pick: (row: Row) => Spread,
  unit: string,
  scale: number,
) {
  parts.push(text(LEFT, top, title, 'font-weight="700"'))
  top += 20
  const values = bars.map((bar) => {
    const row = rows.find((r) => r.condition === bar.condition)
    if (!row) throw new Error(`no data: ${bar.condition}`)
    return { ...bar, ...pick(row) }
  })
  const max = Math.max(...values.map((v) => v.max))
  for (const v of values) {
    const show = (n: number) => String(Math.round((n / scale) * 100) / 100)
    parts.push(
      text(LEFT, top + 30, v.label),
      `<rect x="${LEFT}" y="${top + 40}" width="${(v.median / max) * FULL}" height="32" fill="${v.fill}"/>`,
      text(
        WIDTH - LEFT,
        top + 67,
        `${show(v.median)}${unit}`,
        'font-weight="700" text-anchor="end"',
      ),
      text(
        WIDTH - LEFT,
        top + 30,
        `3回の幅 ${show(v.min)}〜${show(v.max)}`,
        'text-anchor="end" style="font-size:22px"',
      ),
    )
    top += 90
  }
  top += 60
}

const pair = (suffix: string) => [
  { label: 'primary だけ', condition: `primary-${suffix}`, fill: '#1e3a8a' },
  {
    label: 'primary とレプリカに分ける',
    condition: `split-${suffix}`,
    fill: 'url(#h)',
  },
]

panel(
  '返せた量（8人で送り続ける）',
  pair('max'),
  (r) => r.perSecond,
  '件/秒',
  1,
)
panel('p95（毎秒20件を送り続ける）', pair('rate'), (r) => r.p95, '秒', 1000)

writeFileSync(
  output,
  [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${top + 20}" viewBox="0 0 ${WIDTH} ${top + 20}" font-family="Hiragino Sans, Noto Sans JP, sans-serif">`,
    `<defs><pattern id="h" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="14" height="14" fill="#fed7aa"/><rect width="6" height="14" fill="#c2410c"/></pattern></defs>`,
    `<rect width="${WIDTH}" height="${top + 20}" fill="#fff"/>`,
    text(
      WIDTH / 2,
      56,
      '売れ筋ランキングの読み取り',
      'font-weight="700" text-anchor="middle" style="font-size:36px"',
    ),
    ...parts,
    text(
      LEFT,
      top - 10,
      '20秒の試験を3回。手元の PC の値（中央）',
      'style="font-size:24px"',
    ),
    '</svg>',
  ].join('\n'),
)
console.log(`height ${top + 20}`)
