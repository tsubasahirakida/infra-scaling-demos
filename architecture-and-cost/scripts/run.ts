// 月額の表を data/cost.txt に、グラフの元データを data/monthly.json に出す
// node scripts/run.ts
import { writeFileSync } from 'node:fs'
import {
  amount,
  byGroup,
  configs,
  fixed,
  price,
  required,
  total,
  withoutNat,
  type Size,
  type Unit,
} from '../src/cost.ts'

const names: Record<Size, string> = {
  small: '小',
  smallTwoAz: '小・2AZ',
  medium: '中',
  large: '大',
}
const taskCount: Record<Size, number> = {
  small: 1,
  smallTwoAz: 2,
  medium: 2,
  large: 6,
}
// 円の目安に使う為替は仮定
const YEN_PER_USD = 150
const usd = (v: number) => v.toFixed(2)
const money = (v: number) =>
  v.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })

const lines: string[] = []
const summary: Record<string, Record<string, number>> = {}
for (const [size, items] of Object.entries(configs) as [
  Size,
  (typeof configs)[Size],
][]) {
  lines.push(`== ${names[size]}`)
  for (const item of items) {
    const mark = item.optional ? '（必要なら）' : ''
    lines.push(
      `${item.name}${mark} | ${price(item.unit)} × ${item.quantity} = ${usd(amount(item))}`,
    )
  }
  const base = required(items)
  lines.push(`合計（必要ならを除く） ${usd(total(base))}`)
  lines.push(`合計（全部） ${usd(total(items))}`)
  lines.push(
    `円の目安（1ドル${YEN_PER_USD}円と仮定） ${Math.round(total(base) * YEN_PER_USD)}`,
  )
  lines.push(`固定分（ALB、NAT、IPv4） ${usd(fixed(items))}`)
  lines.push(`NAT をやめた場合 ${usd(withoutNat(base, taskCount[size]))}`)
  summary[size] = Object.fromEntries(
    (['alb', 'nat', 'ipv4', 'app', 'db', 'other'] as const).map((g) => [
      g,
      Math.round(byGroup(base, g) * 100) / 100,
    ]),
  )
}

writeFileSync(
  new URL('../data/cost.txt', import.meta.url),
  lines.join('\n') + '\n',
)
writeFileSync(
  new URL('../data/monthly.json', import.meta.url),
  JSON.stringify(summary, null, 2) + '\n',
)
console.log(lines.join('\n'))

// 本文の表（data/tables.md）。上と同じ計算から作る
const sizes: Size[] = ['small', 'smallTwoAz', 'medium', 'large']
const rows: [string, Unit[]][] = [
  ['ALB の時間', ['albHour']],
  ['NAT Gateway', ['natAzHour']],
  ['パブリック IPv4', ['publicIpv4Hour']],
  ['ALB の LCU', ['lcuHour']],
  ['アプリ（Fargate）', ['fargateVcpuHour', 'fargateGbHour']],
  [
    'DB 本体',
    [
      'rdsT4gMicroSingleHour',
      'rdsT4gMicroMultiHour',
      'rdsT4gMediumMultiHour',
      'rdsR8gLargeMultiHour',
      'rdsR8gLargeSingleHour',
    ],
  ],
  ['DB のストレージ', ['rdsGp3SingleGbMonth', 'rdsGp3MultiGbMonth']],
  ['RDS Proxy', ['rdsProxyVcpuHour']],
  ['Valkey', ['valkeyT4gMicroHour', 'valkeyT4gSmallHour']],
  ['SQS', ['sqsMillionRequests']],
]
const cell = (size: Size, units: Unit[]) => {
  const items = configs[size].filter((i) => units.includes(i.unit))
  if (items.length === 0) return 'なし'
  const value = money(total(items))
  return items.every((i) => i.optional) ? `（${value}）` : value
}
const table = [
  `| 項目 | ${sizes.map((s) => names[s]).join(' | ')} |`,
  '| --- | --- | --- | --- | --- |',
  ...rows.map(
    ([name, units]) =>
      `| ${name} | ${sizes.map((s) => cell(s, units)).join(' | ')} |`,
  ),
  `| 合計 | ${sizes
    .map((s) => money(total(required(configs[s]))))
    .join(' | ')} |`,
  `| （ ）も足した合計 | ${sizes.map((s) => money(total(configs[s]))).join(' | ')} |`,
  `| うち固定分 | ${sizes.map((s) => money(fixed(configs[s]))).join(' | ')} |`,
]
writeFileSync(
  new URL('../data/tables.md', import.meta.url),
  table.join('\n') + '\n',
)
console.log(table.join('\n'))
