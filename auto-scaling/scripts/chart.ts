// 量と能力の時系列のグラフ（SVG）を作る。実測ではなく計算値
// node scripts/chart.ts
import { mkdirSync, writeFileSync } from 'node:fs'
import { simulate, step, type Point } from '../src/simulate.ts'

const load = step(400, 1200, 60)
const run = (target: number) =>
  simulate({
    perTask: 100,
    target,
    delaySeconds: 109,
    load,
    durationSeconds: 601,
  }).points

const x = (t: number) => 130 + (t / 600) * 640
const y = (v: number) => 800 - (v / 2500) * 560

// 1秒ごとの値を階段の形の線にする
const path = (points: Point[], value: (p: Point) => number) =>
  points
    .map((p, i) =>
      i === 0
        ? `M${x(p.t)} ${y(value(p))}`
        : `H${x(p.t).toFixed(1)}V${y(value(p)).toFixed(1)}`,
    )
    .join('')

const half = run(0.5)
const eighty = run(0.8)
writeFileSync(
  new URL('../data/step-109s.json', import.meta.url),
  JSON.stringify(
    half
      .map((p, i) => ({
        t: p.t,
        load: p.load,
        capacity50: p.capacity,
        capacity80: eighty[i].capacity,
      }))
      .filter((p) => p.t % 10 === 0),
  ) + '\n',
)

const text = (tx: number, ty: number, body: string, extra = '') =>
  `<text x="${tx}" y="${ty}" ${extra}>${body}</text>`

const grid = [0, 500, 1000, 1500, 2000, 2500]
  .map(
    (v) =>
      `<path d="M130 ${y(v)}H770" stroke="#d1d5db" stroke-width="2"/>` +
      text(118, y(v) + 10, v.toLocaleString('en-US'), 'text-anchor="end"'),
  )
  .join('\n')
const ticks = [0, 100, 200, 300, 400, 500, 600]
  .map((t) => text(x(t), 842, String(t), 'text-anchor="middle"'))
  .join('\n')

// 80% の場合に足りない部分（量と能力の間）を塗る
const gap = eighty
  .filter((p) => p.load > p.capacity)
  .map(
    (p) =>
      `<rect x="${x(p.t).toFixed(1)}" y="${y(p.load).toFixed(1)}" width="1.3" height="${(y(p.capacity) - y(p.load)).toFixed(1)}" fill="#fed7aa"/>`,
  )
  .join('')

const legend = (ly: number, color: string, dash: string, body: string) =>
  `<path d="M40 ${ly - 10}H130" stroke="${color}" stroke-width="6" stroke-dasharray="${dash}"/>` +
  text(150, ly, body)

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="1110" viewBox="0 0 800 1110" font-family="Hiragino Sans, Noto Sans JP, sans-serif" font-size="28" fill="#111">
<rect width="800" height="1110" fill="#fff"/>
${text(400, 52, '量が3倍になったときの台数の追いつき方', 'text-anchor="middle" font-size="34" font-weight="700"')}
${text(400, 100, '実測ではなく計算値', 'text-anchor="middle" font-weight="700"')}
${text(400, 140, '1台100件/秒、立ち上がり109秒と仮定', 'text-anchor="middle"')}
${text(20, 200, '件/秒')}
${grid}
${gap}
<path d="${path(half, (p) => p.capacity)}" fill="none" stroke="#1e3a8a" stroke-width="6" stroke-dasharray="18 10"/>
<path d="${path(eighty, (p) => p.capacity)}" fill="none" stroke="#c2410c" stroke-width="6" stroke-dasharray="6 7"/>
<path d="${path(half, (p) => p.load)}" fill="none" stroke="#111" stroke-width="5"/>
<path d="M130 240V800H770" fill="none" stroke="#111" stroke-width="3"/>
${text(x(330), y(2400) + 44, '目標50%の能力', 'fill="#1e3a8a" font-weight="700"')}
${text(x(500), y(1500) - 16, '目標80%の能力', 'fill="#c2410c" font-weight="700" text-anchor="middle"')}
${text(x(72), y(1200) - 74, '届く量', 'font-weight="700" text-anchor="middle"')}
${ticks}
${text(450, 884, '経過した時間（秒）', 'text-anchor="middle"')}
${legend(940, '#111', 'none', '届く量（実線）')}
${legend(986, '#1e3a8a', '18 10', '目標50%のときの能力（長い破線）')}
${legend(1032, '#c2410c', '6 7', '目標80%のときの能力（点線）')}
<rect x="40" y="1056" width="90" height="28" fill="#fed7aa"/>
${text(150, 1080, '目標80%で足りない分')}
</svg>
`

mkdirSync(new URL('../../figures/', import.meta.url), { recursive: true })
writeFileSync(
  new URL('../../figures/auto-scaling-lag.svg', import.meta.url),
  svg,
)
