import { describe, expect, it } from 'vitest'
import { getWithRetry } from './retry.js'

// 決めた順に status を返す fetch の代わりと、待った時間の記録
function fake(...statuses: number[]) {
  const waits: number[] = []
  let calls = 0
  const request = (() => {
    const status = statuses[Math.min(calls++, statuses.length - 1)]
    return Promise.resolve(new Response(null, { status }))
  }) as typeof fetch
  const sleep = (ms: number) => Promise.resolve(void waits.push(ms))
  return { waits, calls: () => calls, request, sleep, random: () => 1 }
}

describe('getWithRetry', () => {
  it('503 は、間隔を倍にしながら、上限の回数までやり直す', async () => {
    const f = fake(503)
    const res = await getWithRetry('http://x.test', f)
    expect(res.status).toBe(503)
    expect(f.calls()).toBe(3)
    expect(f.waits).toEqual([200, 400])
  })

  it('成功したら、そこで終わる', async () => {
    const f = fake(503, 200)
    expect((await getWithRetry('http://x.test', f)).status).toBe(200)
    expect(f.calls()).toBe(2)
  })

  it('404 はやり直さない', async () => {
    const f = fake(404)
    await getWithRetry('http://x.test', f)
    expect(f.calls()).toBe(1)
  })
})
