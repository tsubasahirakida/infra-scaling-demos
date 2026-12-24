// data/shutdown.json から、利用者に返った失敗の数の棒グラフ（SVG）を書き出す。
// 使い方: node scripts/chart.ts data/shutdown.json ../figures/load-balancer-shutdown-errors.svg
import { readFileSync, writeFileSync } from 'node:fs'

type Row = { name: string; runs: { failed: number; retried: number }[] }

const [dataFile, output] = process.argv.slice(2)
if (!dataFile || !output) {
  throw new Error('usage: node scripts/chart.ts <data.json> <chart.svg>')
}
const rows = JSON.parse(readFileSync(dataFile, 'utf8')) as Row[]

const LABELS: Record<string, string> = {
  none: '1. SIGTERM を受ける処理なし（POST）',
  immediate: '2. すぐ終了する（POST）',
  'immediate-get': '3. すぐ終了する（GET）',
  graceful: '4. アプリで順に止める（POST）',
  deregister: '5. 先に振り分けから外す（POST）',
}

const median = (values: number[]) =>
  [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)] ?? 0

const WIDTH = 800
const LEFT = 40
const UNIT = 90 // 1件あたりの棒の長さ

const text = (x: number, y: number, body: string, attrs = '') =>
  `<text x="${x}" y="${y}" font-size="28" fill="#111" ${attrs}>${body}</text>`

const parts: string[] = []
let top = 130
for (const row of rows) {
  const failed = row.runs.map((r) => r.failed)
  const value = median(failed)
  parts.push(
    text(LEFT, top, LABELS[row.name] ?? row.name, 'font-weight="700"'),
    `<rect x="${LEFT}" y="${top + 16}" width="${Math.max(value * UNIT, 4)}" height="40" fill="#1e3a8a"/>`,
    text(
      LEFT + Math.max(value * UNIT, 4) + 16,
      top + 46,
      `${value}件（3回：${failed.join('、')}）`,
    ),
  )
  top += 115
}

writeFileSync(
  output,
  [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${top + 20}" viewBox="0 0 ${WIDTH} ${top + 20}" font-family="Hiragino Sans, Noto Sans JP, sans-serif">`,
    `<rect width="${WIDTH}" height="${top + 20}" fill="#fff"/>`,
    text(
      WIDTH / 2,
      56,
      '入れ替え中に失敗した件数（中央の値）',
      'font-weight="700" text-anchor="middle" style="font-size:36px"',
    ),
    ...parts,
    text(
      LEFT,
      top,
      '毎秒50件を30秒送る間に、2台のうち1台を止めて起動し直した',
      'style="font-size:24px"',
    ),
    '</svg>',
  ].join('\n'),
)
console.log(`height ${top + 20}`)
