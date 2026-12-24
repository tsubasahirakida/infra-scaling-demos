// 4つの構成の月額を、単価 × 数量で計算する
import prices from '../data/prices.json' with { type: 'json' }

export const HOURS = 730

export type Size = 'small' | 'smallTwoAz' | 'medium' | 'large'
export type Group = 'alb' | 'nat' | 'ipv4' | 'app' | 'db' | 'other'
export type Unit = keyof typeof prices.unit

export type Item = {
  group: Group
  name: string
  unit: Unit
  quantity: number
  // その構成に「必要なら」足す部品
  optional?: boolean
}

export const price = (unit: Unit): number => prices.unit[unit].price
export const amount = (item: Item): number => price(item.unit) * item.quantity

// Fargate のタスクは、vCPU とメモリを別々に数える
const tasks = (count: number, vcpu: number, gb: number): Item[] => [
  {
    group: 'app',
    name: `アプリの vCPU（${count}台 × ${vcpu}）`,
    unit: 'fargateVcpuHour',
    quantity: count * vcpu * HOURS,
  },
  {
    group: 'app',
    name: `アプリのメモリ（${count}台 × ${gb} GB）`,
    unit: 'fargateGbHour',
    quantity: count * gb * HOURS,
  },
]

// どの構成にもある入口と出口（アプリや DB を小さくしても減らない）と、ALB の使った分。
// NAT は AZ 単位の NAT Gateway を、natAzs 個置く
const entrance = (natAzs: number, albAzs: number, lcu: number): Item[] => [
  { group: 'alb', name: 'ALB の時間', unit: 'albHour', quantity: HOURS },
  {
    group: 'nat',
    name: `NAT Gateway（${natAzs}個）`,
    unit: 'natAzHour',
    quantity: natAzs * HOURS,
  },
  {
    group: 'ipv4',
    // ALB は AZ ごとに1つ、NAT Gateway も AZ ごとに1つと数える
    name: `パブリック IPv4（${albAzs + natAzs}個）`,
    unit: 'publicIpv4Hour',
    quantity: (albAzs + natAzs) * HOURS,
  },
  {
    group: 'other',
    name: `ALB の LCU（平均${lcu}と仮定）`,
    unit: 'lcuHour',
    quantity: lcu * HOURS,
  },
]

export const configs: Record<Size, Item[]> = {
  small: [
    ...entrance(1, 2, 1),
    ...tasks(1, 0.5, 1),
    {
      group: 'db',
      name: 'RDS db.t4g.micro（1台）',
      unit: 'rdsT4gMicroSingleHour',
      quantity: HOURS,
    },
    {
      group: 'db',
      name: 'ストレージ 20 GB',
      unit: 'rdsGp3SingleGbMonth',
      quantity: 20,
    },
  ],
  // 小の大きさのまま、2つの AZ にする
  smallTwoAz: [
    ...entrance(2, 2, 1),
    ...tasks(2, 0.5, 1),
    {
      group: 'db',
      name: 'RDS db.t4g.micro Multi-AZ',
      unit: 'rdsT4gMicroMultiHour',
      quantity: HOURS,
    },
    {
      group: 'db',
      name: 'ストレージ 20 GB（Multi-AZ）',
      unit: 'rdsGp3MultiGbMonth',
      quantity: 20,
    },
  ],
  medium: [
    ...entrance(2, 2, 1),
    ...tasks(2, 0.5, 1),
    {
      group: 'db',
      name: 'RDS db.t4g.medium Multi-AZ',
      unit: 'rdsT4gMediumMultiHour',
      quantity: HOURS,
    },
    {
      group: 'db',
      name: 'ストレージ 50 GB（Multi-AZ）',
      unit: 'rdsGp3MultiGbMonth',
      quantity: 50,
    },
    {
      group: 'other',
      name: 'Valkey cache.t4g.micro × 2',
      unit: 'valkeyT4gMicroHour',
      quantity: 2 * HOURS,
      optional: true,
    },
    {
      group: 'other',
      // 無料の100万リクエストを引いた900万。1件の仕事で3回ほど使う
      name: 'SQS 1,000万リクエスト（無料枠を引く）',
      unit: 'sqsMillionRequests',
      quantity: 10 - 1,
      optional: true,
    },
  ],
  large: [
    ...entrance(3, 3, 3),
    ...tasks(6, 1, 2),
    {
      group: 'db',
      name: 'RDS db.r8g.large Multi-AZ',
      unit: 'rdsR8gLargeMultiHour',
      quantity: HOURS,
    },
    {
      group: 'db',
      name: 'ストレージ 100 GB（Multi-AZ）',
      unit: 'rdsGp3MultiGbMonth',
      quantity: 100,
    },
    {
      group: 'db',
      // レプリカのある AZ が1つ消えても1台残るように、2台
      name: 'リードレプリカ db.r8g.large × 2',
      unit: 'rdsR8gLargeSingleHour',
      quantity: 2 * HOURS,
    },
    {
      group: 'db',
      name: 'レプリカのストレージ 100 GB × 2',
      unit: 'rdsGp3SingleGbMonth',
      quantity: 200,
    },
    {
      group: 'db',
      name: 'RDS Proxy（primary の 2 vCPU 分）',
      unit: 'rdsProxyVcpuHour',
      quantity: 2 * HOURS,
    },
    {
      group: 'other',
      name: 'Valkey cache.t4g.small × 2',
      unit: 'valkeyT4gSmallHour',
      quantity: 2 * HOURS,
    },
    {
      group: 'other',
      name: 'SQS 5,000万リクエスト（無料枠を引く）',
      unit: 'sqsMillionRequests',
      quantity: 50 - 1,
    },
  ],
}

export const total = (items: Item[]): number =>
  items.reduce((sum, item) => sum + amount(item), 0)

// 「必要なら」の部品を除いた構成
export const required = (items: Item[]): Item[] =>
  items.filter((item) => !item.optional)

export const byGroup = (items: Item[], group: Group): number =>
  total(items.filter((item) => item.group === group))

// 固定分：アプリや DB を小さくしても減らない、入口と出口の費用
export const fixed = (items: Item[]): number =>
  byGroup(items, 'alb') + byGroup(items, 'nat') + byGroup(items, 'ipv4')

// NAT Gateway をやめて、タスクをパブリックサブネットに置く場合。
// NAT の分と NAT の IPv4 がなくなり、タスクの IPv4 が増える
export const withoutNat = (items: Item[], taskCount: number): number => {
  const natAzs = items.find((i) => i.group === 'nat')!.quantity / HOURS
  return (
    total(items) -
    byGroup(items, 'nat') +
    (taskCount - natAzs) * HOURS * price('publicIpv4Hour')
  )
}
