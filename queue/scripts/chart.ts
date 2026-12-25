// data/backlog.csv（3回の中央の値）からグラフの SVG を作る。
// 使い方: node scripts/chart.ts data/backlog.csv ../figures/queue-backlog.svg
import { readFileSync, writeFileSync } from 'node:fs'

const [input, output] = process.argv.slice(2)
if (!input || !output) {
  throw new Error('usage: node scripts/chart.ts <csv> <chart.svg>')
}
const rows = readFileSync(input, 'utf8')
  .trim()
  .split('\n')
  .slice(1)
  .map((line) => line.split(',').map(Number))
  .map(([second = 0, waiting = 0, , , oldest = 0]) => ({
    second,
    waiting,
    oldest,
  }))

const WIDTH = 800
const HEIGHT = 1000
const LEFT = 110
const RIGHT = 760
const END = 70
const x = (second: number) => LEFT + (second * (RIGHT - LEFT)) / END
const text = (tx: number, ty: number, body: string, attrs = '') =>
  `<text x="${tx}" y="${ty}" font-size="28" fill="#111" text-anchor="middle" ${attrs}>${body}</text>`

function panel(
  title: string,
  top: number,
  max: number,
  ticks: number[],
  key: 'waiting' | 'oldest',
  color: string,
): string {
  const bottom = top + 300
  const y = (value: number) => bottom - (value / max) * 270
  const parts = [
    text(20, top - 5, title, 'font-weight="700" style="text-anchor:start"'),
  ]
  for (const tick of ticks) {
    parts.push(
      `<line x1="${LEFT}" x2="${RIGHT}" y1="${y(tick)}" y2="${y(tick)}" stroke="#d1d5db" stroke-width="2"/>`,
      text(LEFT - 12, y(tick) + 9, String(tick), 'style="text-anchor:end"'),
    )
  }
  const points = rows
    .filter((r) => r.second <= END)
    .map((r) => `${x(r.second)},${y(r[key])}`)
  parts.push(
    `<polyline points="${points.join(' ')}" fill="none" stroke="${color}" stroke-width="5"/>`,
    `<line x1="${x(30)}" x2="${x(30)}" y1="${y(max)}" y2="${bottom}" stroke="#111" stroke-width="3" stroke-dasharray="8 8"/>`,
    `<line x1="${x(60)}" x2="${x(60)}" y1="${y(max)}" y2="${bottom}" stroke="#111" stroke-width="3" stroke-dasharray="2 8"/>`,
  )
  return parts.join('\n')
}

const svg = [
  `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}" font-family="Hiragino Sans, Noto Sans JP, sans-serif">`,
  `<rect width="${WIDTH}" height="${HEIGHT}" fill="#fff"/>`,
  text(
    WIDTH / 2,
    50,
    'キューにたまった仕事',
    'font-weight="700" style="font-size:36px"',
  ),
  text(WIDTH / 2, 100, '破線：30秒目にワーカーを1つから6つへ'),
  text(WIDTH / 2, 140, '点線：60秒目に注文（毎秒10件）を止める'),
  panel(
    '終わっていない仕事（件）',
    200,
    240,
    [0, 80, 160, 240],
    'waiting',
    '#c2410c',
  ),
  panel(
    '一番古い仕事を待たせている時間（秒）',
    580,
    24,
    [0, 8, 16, 24],
    'oldest',
    '#1e3a8a',
  ),
  ...[0, 10, 20, 30, 40, 50, 60, 70].map((s) => text(x(s), 920, String(s))),
  text(WIDTH / 2, 970, '注文を送り始めてからの秒数（3回の中央の値）'),
  '</svg>',
].join('\n')

writeFileSync(output, svg)
