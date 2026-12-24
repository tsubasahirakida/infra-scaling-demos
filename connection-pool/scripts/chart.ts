// data/pool.json から、接続の数と失敗の割合の棒グラフ（SVG）を書き出す。
// 使い方: node scripts/chart.ts data/pool.json ../figures/connection-pool-errors.svg
import { readFileSync, writeFileSync } from 'node:fs'

type Spread = { median: number; min: number; max: number }
type Row = { condition: string; failedPercent: Spread; connections: Spread }

const [dataFile, output] = process.argv.slice(2)
if (!dataFile || !output) {
  throw new Error('usage: node scripts/chart.ts <data.json> <chart.svg>')
}
const rows = JSON.parse(readFileSync(dataFile, 'utf8')) as Row[]

const LABELS: Record<string, string> = {
  '4x10-intx': '1. 4台×10本・中で待つ',
  '12x10-intx': '2. 12台×10本・中で待つ',
  '12x7-intx': '3. 12台×7本・中で待つ',
  '12x7-outside': '4. 12台×7本・外で待つ',
}

// 図は条件1〜4だけ。5〜7は本文の表で比べる
const shown = rows.filter((row) => row.condition in LABELS)
const FAILURES: Record<string, string> = {
  '4x10-intx': '時間切れ',
  '12x10-intx': '接続拒否',
  '12x7-intx': '時間切れ',
  '12x7-outside': '失敗なし',
}

const WIDTH = 800
const LEFT = 40
const FULL = 600

const text = (x: number, y: number, body: string, attrs = '') =>
  `<text x="${x}" y="${y}" font-size="28" fill="#111" ${attrs}>${body}</text>`

const parts: string[] = []
let top = 130

function panel(
  title: string,
  max: number,
  pick: (row: Row) => Spread,
  unit: string,
  fill: string,
  limit?: number,
  note?: (row: Row) => string,
) {
  parts.push(text(LEFT, top, title, 'font-weight="700"'))
  top += 20
  const start = top
  for (const row of shown) {
    const { median } = pick(row)
    // 0 のときは棒を描かない
    const width = (median / max) * FULL
    parts.push(
      text(LEFT, top + 30, LABELS[row.condition] ?? row.condition),
      median > 0
        ? `<rect x="${LEFT}" y="${top + 40}" width="${width}" height="32" fill="${fill}"/>`
        : '',
      // 上限の線と重ならないように、値は右端にそろえる
      text(
        WIDTH - LEFT,
        top + 67,
        `${median}${unit}${note ? `（${note(row)}）` : ''}`,
        'font-weight="700" text-anchor="end"',
      ),
    )
    top += 86
  }
  if (limit !== undefined) {
    const x = LEFT + (limit / max) * FULL
    parts.push(
      `<line x1="${x}" x2="${x}" y1="${start}" y2="${top}" stroke="#b91c1c" stroke-width="4" stroke-dasharray="6 8"/>`,
      text(
        x,
        top + 30,
        `DB の上限 ${limit}本`,
        'font-weight="700" text-anchor="middle" style="fill:#b91c1c"',
      ),
    )
    top += 40
  }
  top += 60
}

panel(
  '失敗の割合と中身',
  100,
  (r) => r.failedPercent,
  '%',
  'url(#h)',
  undefined,
  (r) => FAILURES[r.condition] ?? '',
)
panel(
  'DB に開いた接続の数（最大）',
  120,
  (r) => r.connections,
  '本',
  '#1e3a8a',
  100,
)

writeFileSync(
  output,
  [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${top + 20}" viewBox="0 0 ${WIDTH} ${top + 20}" font-family="Hiragino Sans, Noto Sans JP, sans-serif">`,
    `<defs><pattern id="h" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="14" height="14" fill="#fed7aa"/><rect width="6" height="14" fill="#c2410c"/></pattern></defs>`,
    `<rect width="${WIDTH}" height="${top + 20}" fill="#fff"/>`,
    text(
      WIDTH / 2,
      56,
      '接続の数と失敗の割合',
      'font-weight="700" text-anchor="middle" style="font-size:36px"',
    ),
    ...parts,
    text(
      LEFT,
      top - 10,
      '毎秒600件の注文を30秒。3回の中央の値',
      'style="font-size:24px"',
    ),
    '</svg>',
  ].join('\n'),
)
console.log(`height ${top + 20}`)
