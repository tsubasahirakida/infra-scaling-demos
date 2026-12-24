// 構成図2枚と、月額の内訳の図（SVG）を作る
// node scripts/chart.ts
import { mkdirSync, writeFileSync } from 'node:fs'
import {
  byGroup,
  configs,
  required,
  total,
  type Group,
  type Size,
} from '../src/cost.ts'

const figures = new URL('../../figures/', import.meta.url)
mkdirSync(figures, { recursive: true })

const money = (v: number) => Math.round(v).toLocaleString('en-US')
const monthly = (size: Size) => money(total(required(configs[size])))

const text = (x: number, y: number, body: string, extra = '') =>
  `<text x="${x}" y="${y}" ${extra}>${body}</text>`
const center = (x: number, y: number, body: string, extra = '') =>
  text(x, y, body, `text-anchor="middle" ${extra}`)
const bold = 'font-weight="700"'

const frame = (height: number, body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="${height}" viewBox="0 0 800 ${height}" font-family="Hiragino Sans, Noto Sans JP, sans-serif" font-size="28" fill="#111">
<rect width="800" height="${height}" fill="#fff"/>
<defs><marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0L10 5L0 10z"/></marker></defs>
${body}
</svg>
`

// 箱。lines は中央そろえの文字
const box = (
  x: number,
  y: number,
  w: number,
  h: number,
  lines: string[],
  fill: string,
  extra = '',
) => {
  const first = y + h / 2 - (lines.length - 1) * 17 + 10
  return [
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="8" fill="${fill}" stroke="#111" stroke-width="3" ${extra}/>`,
    ...lines.map((l, i) => center(x + w / 2, first + i * 34, l)),
  ].join('')
}
const path = (d: string, dash = 'none') =>
  `<path d="${d}" stroke="#111" stroke-width="3" stroke-dasharray="${dash}" fill="none" marker-end="url(#arrow)"/>`
const line = (x1: number, y1: number, x2: number, y2: number, dash = 'none') =>
  path(`M${x1} ${y1}L${x2} ${y2}`, dash)
// AZ の名前は、矢印が通らない外側の角に置く
const azFrame = (
  x: number,
  y: number,
  w: number,
  h: number,
  name: string,
  side: 'left' | 'right' = 'left',
) =>
  [
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="12" fill="#f3f4f6" stroke="#6b7280" stroke-width="3" stroke-dasharray="12 8"/>`,
    side === 'left'
      ? text(x + 14, y + 36, name, bold)
      : text(x + w - 14, y + 36, name, `text-anchor="end" ${bold}`),
  ].join('')

const APP = '#fde68a'
const DB = '#bfdbfe'

// 2つの AZ を使う構成の1段分
const twoAz = (
  top: number,
  size: Size,
  title: string,
  apps: [string[], string[] | null],
  dbs: [string[], string[] | null],
  note: string,
) => {
  const xs = [30, 410]
  const out = [
    text(30, top + 34, `${title}：約${monthly(size)}ドル/月`, bold),
    box(250, top + 54, 300, 56, ['ALB'], '#fff'),
    ...xs.map((x, i) =>
      azFrame(
        x,
        top + 150,
        360,
        290,
        ['AZ-a', 'AZ-c'][i],
        i === 0 ? 'left' : 'right',
      ),
    ),
  ]
  apps.forEach((a, i) => {
    if (!a) return
    const x = xs[i] + 40
    out.push(box(x, top + 200, 280, 86, a, APP))
    out.push(line(i === 0 ? 310 : 490, top + 110, x + 140, top + 197))
    // アプリは primary（AZ-a の DB）につなぐ
    out.push(
      i === 0
        ? line(210, top + 286, 210, top + 335)
        : line(470, top + 286, 322, top + 335),
    )
  })
  dbs.forEach((d, i) => {
    if (d) out.push(box(xs[i] + 40, top + 338, 280, 86, d, DB))
    else out.push(center(xs[i] + 180, top + 300, '何も置かない'))
  })
  if (dbs[1]) out.push(line(350, top + 396, 447, top + 396, '8 8'))
  out.push(center(400, top + 480, note))
  return out.join('\n')
}

writeFileSync(
  new URL('architecture-and-cost-sizes.svg', figures),
  frame(
    1640,
    [
      twoAz(
        10,
        'small',
        '小',
        [['アプリ 1台'], null],
        [['DB（予備なし）'], null],
        'DB が壊れると、復元に数時間のことも',
      ),
      twoAz(
        530,
        'smallTwoAz',
        '小・2AZ',
        [['アプリ 1台'], ['アプリ 1台']],
        [['DB primary'], ['DB 予備']],
        '大きさは小のまま、2か所に置く',
      ),
      twoAz(
        1050,
        'medium',
        '中',
        [
          ['アプリ 1台〜', '自動で増減'],
          ['アプリ 1台〜', '自動で増減'],
        ],
        [
          ['DB primary', '（大きめ）'],
          ['DB 予備', '（大きめ）'],
        ],
        '必要なら Valkey と SQS を足す',
      ),
      center(400, 1580, '実線は通信、点線は複製。NAT などは省略'),
      center(400, 1624, 'CDN は ALB の手前に置く'),
    ].join('\n'),
  ),
)

// 大：3つの AZ
const xs3 = [20, 280, 540]
const large = [
  text(30, 44, `大：約${monthly('large')}ドル/月`, bold),
  box(250, 70, 300, 56, ['ALB'], '#fff'),
  ...xs3.map((x, i) =>
    azFrame(x, 170, 240, 650, `AZ-${'acd'[i]}`, i === 2 ? 'right' : 'left'),
  ),
  ...xs3.map((x, i) =>
    [
      line([300, 400, 500][i], 126, x + 120, 219),
      box(x + 15, 222, 210, 80, ['アプリ 2台'], APP),
      line(x + 120, 302, [260, 400, 540][i], 367),
    ].join(''),
  ),
  box(60, 370, 680, 70, ['RDS Proxy（接続を共有）'], '#fff'),
  box(35, 530, 210, 100, ['DB', 'primary'], DB),
  box(295, 530, 210, 100, ['DB 予備'], DB),
  line(140, 440, 140, 527),
  line(245, 580, 292, 580, '8 8'),
  box(295, 690, 210, 100, ['レプリカ1'], DB),
  box(555, 690, 210, 100, ['レプリカ2'], DB),
  // 複製は primary の下から、各レプリカへ
  path('M80 630V855H660V793', '8 8'),
  path('M400 855V793', '8 8'),
  box(60, 900, 330, 70, ['Valkey（2台）'], '#fff'),
  box(410, 900, 330, 70, ['SQS'], '#fff'),
  center(400, 1020, '読み取りはアプリからレプリカへも送る'),
  center(400, 1064, '実線は通信、点線は複製。NAT などは省略'),
  center(400, 1108, '負荷制限はアプリの中に入れる'),
]
writeFileSync(
  new URL('architecture-and-cost-sizes-large.svg', figures),
  frame(1130, large.join('\n')),
)

// 月額の内訳
const sizes: Size[] = ['small', 'smallTwoAz', 'medium', 'large']
const names: Record<Size, string> = {
  small: '小',
  smallTwoAz: '小・2AZ',
  medium: '中',
  large: '大',
}
const parts: { label: string; groups: Group[]; fill: string }[] = [
  {
    label: '固定分（ALB・NAT・IPv4）',
    groups: ['alb', 'nat', 'ipv4'],
    fill: 'url(#stripe)',
  },
  { label: 'アプリ', groups: ['app'], fill: '#fbbf24' },
  { label: 'DB', groups: ['db'], fill: '#1e3a8a' },
  {
    label: 'その他（LCU・キャッシュ・キュー）',
    groups: ['other'],
    fill: 'url(#dots)',
  },
]
const value = (size: Size, groups: Group[]) =>
  groups.reduce((s, g) => s + byGroup(required(configs[size]), g), 0)

const max = 1500
const width = 520
const bars = sizes
  .map((size, i) => {
    const y = 130 + i * 100
    let x = 160
    const segments = parts.map((p) => {
      const w = (value(size, p.groups) / max) * width
      const rect = `<rect x="${x.toFixed(1)}" y="${y}" width="${w.toFixed(1)}" height="60" fill="${p.fill}" stroke="#111" stroke-width="2"/>`
      x += w
      return rect
    })
    return [
      text(20, y + 41, names[size], bold),
      ...segments,
      text(x + 12, y + 41, monthly(size), bold),
    ].join('\n')
  })
  .join('\n')

const legend = parts
  .map((p, i) => {
    const y = 560 + i * 120
    return [
      `<rect x="30" y="${y}" width="44" height="34" fill="${p.fill}" stroke="#111" stroke-width="2"/>`,
      text(90, y + 27, p.label, bold),
      ...sizes.map((size, j) =>
        text(
          [30, 185, 440, 615][j],
          y + 74,
          `${names[size]} ${money(value(size, p.groups))}`,
        ),
      ),
    ].join('\n')
  })
  .join('\n')

writeFileSync(
  new URL('architecture-and-cost-monthly.svg', figures),
  frame(
    1090,
    [
      `<defs>
<pattern id="stripe" width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="12" height="12" fill="#fff"/><rect width="6" height="12" fill="#c2410c"/></pattern>
<pattern id="dots" width="12" height="12" patternUnits="userSpaceOnUse"><rect width="12" height="12" fill="#fff"/><circle cx="6" cy="6" r="3" fill="#374151"/></pattern>
</defs>`,
      center(400, 52, '月額の内訳（ドル）', `font-size="34" ${bold}`),
      center(400, 96, '計算値。通信量などは含まない'),
      bars,
      legend,
      center(400, 1064, '中は Valkey と SQS を含まない'),
    ].join('\n'),
  ),
)
