import { describe, expect, it } from 'vitest'
import { simulate, step, type Scenario } from './simulate.ts'

const base: Scenario = {
  perTask: 100,
  target: 0.5,
  delaySeconds: 109,
  load: step(400, 1200, 60),
  durationSeconds: 900,
}

describe('simulate', () => {
  it('量が変わらなければ、台数も変わらず、あふれない', () => {
    const r = simulate({ ...base, load: () => 400 })
    expect(r.startTasks).toBe(8)
    expect(r.endTasks).toBe(8)
    expect(r.overflow).toBe(0)
  })

  it('目標50%は、1回の増加で3倍の量に届く', () => {
    const r = simulate(base)
    expect(r.overflow).toBe((1200 - 800) * 109)
    expect(r.shortSeconds).toBe(109)
  })

  it('目標80%は、使用率が頭打ちになるので3回かかる', () => {
    const r = simulate({ ...base, target: 0.8 })
    expect(r.startTasks).toBe(5)
    expect(r.overflow).toBe((700 + 500 + 300) * 109)
    expect(r.shortSeconds).toBe(109 * 3)
  })
})
