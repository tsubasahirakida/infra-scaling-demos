import { describe, expect, it } from 'vitest'
import { requiredTasks, spread, survivors, totalTasks } from './capacity.ts'

describe('AZ が1つ消えても足りる台数', () => {
  it('どの組み合わせでも、残りが必要な台数以上になり、1台減らすと足りない', () => {
    for (let n = 1; n <= 30; n++) {
      for (const azs of [2, 3, 4]) {
        const total = totalTasks(n, azs)
        expect(survivors(total, azs)).toBeGreaterThanOrEqual(n)
        expect(survivors(total - 1, azs)).toBeLessThan(n)
      }
    }
  })

  it('3台必要なら、2 AZ では6台、3 AZ では5台', () => {
    expect(totalTasks(3, 2)).toBe(6)
    expect(totalTasks(3, 3)).toBe(5)
    expect(spread(5, 3)).toEqual([2, 2, 1])
  })

  it('ピーク600件、1台400件、使用率60% なら3台', () => {
    expect(requiredTasks(600, 400, 0.6)).toBe(3)
  })
})
