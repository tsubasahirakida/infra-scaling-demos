import { describe, expect, it } from 'vitest'
import {
  byGroup,
  configs,
  fixed,
  HOURS,
  required,
  total,
  withoutNat,
} from './cost.ts'

describe('月額の計算', () => {
  it('小さい構成は、固定分がアプリより高い', () => {
    expect(fixed(configs.small)).toBeGreaterThan(byGroup(configs.small, 'app'))
  })

  it('小さい構成の固定分は、手計算と一致する', () => {
    const byHand = (0.0243 + 0.062 * 1 + 0.005 * 3) * HOURS
    expect(fixed(configs.small)).toBeCloseTo(byHand, 6)
  })

  it('段を上げるほど高くなる', () => {
    const sizes = ['small', 'smallTwoAz', 'medium', 'large'] as const
    const totals = sizes.map((s) => total(required(configs[s])))
    expect(totals).toEqual([...totals].sort((a, b) => a - b))
    expect(totals[1]).toBeCloseTo(215.7, 1)
  })

  it('区分の合計は、全体の合計と一致する', () => {
    for (const items of Object.values(configs)) {
      const groups = ['alb', 'nat', 'ipv4', 'app', 'db', 'other'] as const
      const sum = groups.reduce((s, g) => s + byGroup(items, g), 0)
      expect(sum).toBeCloseTo(total(items), 6)
    }
  })

  it('小さい構成で NAT をやめると、NAT の分だけ下がる', () => {
    expect(total(configs.small) - withoutNat(configs.small, 1)).toBeCloseTo(
      0.062 * HOURS,
      6,
    )
  })
})
