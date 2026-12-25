import { describe, expect, it } from 'vitest'
import { createApp } from './app.js'
import { createLimiter } from './limit.js'
import type { Query } from './query.js'

// 返事を、呼び出し側が release するまで止めておく DB の代わり
function slowDb() {
  const waiting: (() => void)[] = []
  const query = (<Row extends object>() =>
    new Promise<Row[]>((resolve) => {
      waiting.push(() => resolve([{} as Row]))
    })) satisfies Query
  return {
    waiting,
    query,
    release: () => waiting.splice(0).forEach((f) => f()),
  }
}

const tick = () => new Promise((resolve) => setImmediate(resolve))

describe('同時に受ける数の上限', () => {
  it('上限を超えた分は、待たせず 503 と Retry-After を返す', async () => {
    const db = slowDb()
    const app = createApp(db.query, { limiter: createLimiter(2) })
    const first = app.request('/categories/a/stats')
    const second = app.request('/categories/a/stats')
    await tick()

    const third = await app.request('/categories/a/stats')
    expect(third.status).toBe(503)
    expect(third.headers.get('retry-after')).toBe('1')
    expect(db.waiting).toHaveLength(2)

    db.release()
    expect((await first).status).toBe(200)
    expect((await second).status).toBe(200)
  })

  it('終わった分の空きは、次の人が使える。失敗しても空きは戻る', async () => {
    const failing = (() => Promise.reject(new Error('timeout'))) as Query
    const app = createApp(failing, { limiter: createLimiter(1) })
    for (let i = 0; i < 3; i++) {
      const res = await app.request('/categories/a/stats')
      expect(await res.json()).toEqual({ error: 'unavailable' })
    }
  })

  it('半分埋まったら、おすすめ欄を断り、集計は受ける', async () => {
    const db = slowDb()
    const app = createApp(db.query, { limiter: createLimiter(2) })
    const first = app.request('/categories/a/stats')
    await tick()

    const low = await app.request('/categories/a/recommended')
    expect(low.status).toBe(503)
    const high = app.request('/categories/a/stats')
    await tick()
    db.release()
    expect([(await first).status, (await high).status]).toEqual([200, 200])
  })

  it('ヘルスチェックは、満員でも返す', async () => {
    const app = createApp(slowDb().query, { limiter: createLimiter(0) })
    expect((await app.request('/healthz')).status).toBe(200)
  })
})
