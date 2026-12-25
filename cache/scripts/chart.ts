// data/timeline.json（1回目の、1秒ごとの記録）からグラフの SVG を作る。
// 使い方: node scripts/chart.ts data/timeline.json ../figures/cache-ranking.svg
import { readFileSync, writeFileSync } from 'node:fs'

type Second = { second: number; maxMs: number; queries: number }
type Line = { condition: string; seconds: Second[] }

const [input, output] = process.argv.slice(2)
if (!input || !output) {
  throw new Error('usage: node scripts/chart.ts <timeline> <chart.svg>')
}
const [plain, merged] = JSON.parse(readFileSync(input, 'utf8')) as Line[]
if (!plain || !merged) throw new Error('timeline needs 2 conditions')

const WIDTH = 800
const HEIGHT = 1360
const LEFT = 130
const RIGHT = 760
const x = (second: number) => LEFT + ((second + 0.5) * (RIGHT - LEFT)) / 50

const text = (tx: number, ty: number, body: string, attrs = '') =>
  `<text x="${tx}" y="${ty}" font-size="28" fill="#111" text-anchor="middle" ${attrs}>${body}</text>`
const start = 'style="text-anchor:start"'
const end = 'style="text-anchor:end"'

// 1つの条件の欄：上が一番遅かった応答（対数の目盛り）、下が始めた集計の数
function panel(title: string, line: Line, top: number, color: string) {
  const latencyBottom = top + 300
  const y = (ms: number) =>
    latencyBottom - (Math.log10(Math.max(ms, 1)) / 4) * 260
  const barBase = top + 500
  const bar = (count: number) => (count / 80) * 120
  const parts = [text(20, top, title, `font-weight="700" ${start}`)]
  for (const tick of [1, 10, 100, 1000, 10000]) {
    parts.push(
      `<line x1="${LEFT}" x2="${RIGHT}" y1="${y(tick)}" y2="${y(tick)}" stroke="#d1d5db" stroke-width="2"/>`,
      text(LEFT - 12, y(tick) + 9, tick.toLocaleString('en-US'), end),
    )
  }
  parts.push(
    `<polyline points="${line.seconds.map((s) => `${x(s.second)},${y(s.maxMs)}`).join(' ')}" fill="none" stroke="${color}" stroke-width="4"/>`,
    text(20, latencyBottom + 55, '始めた集計の数（1秒あたり）', start),
  )
  for (const tick of [0, 40, 80]) {
    parts.push(
      `<line x1="${LEFT}" x2="${RIGHT}" y1="${barBase - bar(tick)}" y2="${barBase - bar(tick)}" stroke="#d1d5db" stroke-width="2"/>`,
      text(LEFT - 12, barBase + 9 - bar(tick), String(tick), end),
    )
  }
  for (const s of line.seconds.filter((s) => s.queries > 0)) {
    const height = bar(s.queries)
    // 隣の秒にも棒があるときは、数字が重ならないように左右へずらす
    const busy = (second: number) => (line.seconds[second]?.queries ?? 0) > 0
    const anchor = busy(s.second + 1)
      ? 'end'
      : busy(s.second - 1)
        ? 'start'
        : 'middle'
    parts.push(
      `<rect x="${x(s.second) - 5}" y="${barBase - height}" width="10" height="${height}" fill="${color}"/>`,
      text(
        x(s.second),
        barBase - height - 8,
        String(s.queries),
        `style="font-size:22px;text-anchor:${anchor}"`,
      ),
    )
  }
  return parts.join('\n')
}

const svg = [
  `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}" font-family="Hiragino Sans, Noto Sans JP, sans-serif">`,
  `<rect width="${WIDTH}" height="${HEIGHT}" fill="#fff"/>`,
  text(
    WIDTH / 2,
    50,
    '期限切れの瞬間に起きること',
    'font-weight="700" style="font-size:36px"',
  ),
  text(WIDTH / 2, 96, '線：その秒に送った中で一番遅かった応答（ms）'),
  panel('まとめない（CACHE=on）', plain, 165, '#c2410c'),
  panel('作り直しをまとめる（coalesce）', merged, 745, '#1e3a8a'),
  ...[0, 10, 20, 30, 40, 50].map((s) =>
    text(LEFT + (s * (RIGHT - LEFT)) / 50, 1285, String(s)),
  ),
  text(WIDTH / 2, 1335, '負荷をかけ始めてからの秒数（毎秒100件、TTL 10秒）'),
  '</svg>',
].join('\n')

writeFileSync(output, svg)
