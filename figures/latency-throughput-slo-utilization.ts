// 使用率と応答時間の倍率のグラフ（SVG）を作る。実測ではなくモデルの計算値
// node figures/latency-throughput-slo-utilization.ts
import { writeFileSync } from 'node:fs'

const oneServer = (u: number) => 1 / (1 - u)

const manyServers = (u: number, c: number) => {
  const load = c * u
  let term = 1
  let sum = 0
  for (let k = 0; k < c; k++) {
    sum += term
    term *= load / (k + 1)
  }
  const last = term / (1 - u)
  return 1 + last / (sum + last) / (c * (1 - u))
}

const maxY = 20
const x = (u: number) => 110 + u * 610
const y = (v: number) => 670 - (v / maxY) * 480

const curve = (f: (u: number) => number) =>
  Array.from({ length: 1000 }, (_, i) => i / 1000)
    .filter((u) => f(u) <= maxY)
    .map((u) => `${x(u).toFixed(1)},${y(f(u)).toFixed(1)}`)
    .join(' ')

const text = (tx: number, ty: number, size: number, body: string, extra = '') =>
  `<text x="${tx}" y="${ty}" font-size="${size}" ${extra}>${body}</text>`

const grid = [1, 5, 10, 15, 20]
  .map(
    (v) =>
      `<path d="M110 ${y(v)}H720" stroke="#cbd5e1" stroke-width="2"/>` +
      text(98, y(v) + 10, 28, `${v}倍`, 'text-anchor="end"'),
  )
  .join('\n')

const ticks = [0, 0.25, 0.5, 0.75, 1]
  .map((u) => text(x(u), 712, 28, `${u * 100}%`, 'text-anchor="middle"'))
  .join('\n')

const points = [0.5, 0.8, 0.9]
  .map((u) => {
    const v = oneServer(u)
    return (
      `<circle cx="${x(u)}" cy="${y(v)}" r="8" fill="#1e3a8a"/>` +
      text(x(u) - 14, y(v) - 14, 30, `${u * 100}%で${v.toFixed(0)}倍`, 'text-anchor="end" font-weight="700"')
    )
  })
  .join('\n')

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="840" viewBox="0 0 800 840" font-family="Hiragino Sans, Noto Sans JP, sans-serif" fill="#111">
<rect width="800" height="840" fill="#fff"/>
${text(400, 50, 34, '使用率が上がると応答時間は急に伸びる', 'text-anchor="middle" font-weight="700"')}
${text(400, 94, 28, '実測ではなく、待ち行列モデルの計算値', 'text-anchor="middle"')}
${text(20, 140, 26, '応答時間 ÷ 処理時間')}
${grid}
<path d="M110 180V670H720" fill="none" stroke="#111" stroke-width="3"/>
<polyline points="${curve(oneServer)}" fill="none" stroke="#1e3a8a" stroke-width="6"/>
<polyline points="${curve((u) => manyServers(u, 4))}" fill="none" stroke="#c2410c" stroke-width="6" stroke-dasharray="16 10"/>
${points}
${ticks}
${text(415, 752, 28, '使用率', 'text-anchor="middle"')}
<path d="M80 796H160" stroke="#1e3a8a" stroke-width="6"/>
${text(176, 806, 28, '窓口1つ（実線）')}
<path d="M450 796H530" stroke="#c2410c" stroke-width="6" stroke-dasharray="16 10"/>
${text(546, 806, 28, '窓口4つ（破線）')}
</svg>
`

writeFileSync(new URL('./latency-throughput-slo-utilization.svg', import.meta.url), svg)
