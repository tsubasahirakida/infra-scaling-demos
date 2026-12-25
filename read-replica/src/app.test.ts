import { describe, expect, it } from 'vitest'
import { createApp } from './app.js'
import type { Query } from './query.js'
import { waitForReplay } from './wait.js'

// DB の代わり。送られた SQL を記録して、決めた行を返す
function fake(status = 'success') {
  const sqls: string[] = []
  const query = (<Row extends object>(sql: string) => {
    sqls.push(sql)
    const row = { id: 7, lsn: '0/3000148', status }
    return Promise.resolve([row] as unknown as Row[])
  }) satisfies Query
  return { sqls, query }
}

function setup(rankingFrom: 'primary' | 'split' = 'split', status = 'success') {
  const primary = fake()
  const replica = fake(status)
  const app = createApp(
    { primary: primary.query, replica: replica.query },
    { rankingFrom },
  )
  const source = async (path: string, cookie?: string) => {
    const res = await app.request(path, {
      headers: cookie ? { Cookie: cookie } : {},
    })
    return ((await res.json()) as { source: string }).source
  }
  return { app, primary, replica, source }
}

describe('読み先', () => {
  it('ランキングは primary とレプリカに交互に送る', async () => {
    const { app, primary, replica } = setup()
    for (let i = 0; i < 4; i++) await app.request('/ranking')
    expect([primary.sqls.length, replica.sqls.length]).toEqual([2, 2])
  })

  it('primary 指定なら、ランキングもレプリカに送らない', async () => {
    const { app, replica } = setup('primary')
    await app.request('/ranking')
    expect(replica.sqls).toEqual([])
  })

  it('注文は primary にだけ書き、LSN と Cookie を返す', async () => {
    const { app, replica } = setup()
    const res = await app.request('/users/1/orders', { method: 'POST' })
    expect(res.status).toBe(201)
    expect(await res.json()).toEqual({ id: 7, lsn: '0/3000148' })
    expect(res.headers.get('set-cookie')).toContain('Max-Age=5')
    expect(replica.sqls).toEqual([])
  })

  it('sticky は、書いた人の Cookie があれば primary', async () => {
    const { source } = setup()
    expect(await source('/users/1/orders?read=sticky')).toBe('replica')
    expect(await source('/users/1/orders?read=sticky', 'wrote=1')).toBe(
      'primary',
    )
  })

  it('wait は、追いつけばレプリカ、時間切れなら primary', async () => {
    const path = '/users/1/orders?read=wait&lsn=0/3000148'
    expect(await setup().source(path)).toBe('replica')
    expect(await setup('split', 'timeout').source(path)).toBe('primary')
  })
})

describe('waitForReplay', () => {
  it('LSN の形でない値は SQL に入れない', async () => {
    const replica = fake()
    const ok = await waitForReplay(replica.query, "0/1'; DROP TABLE x", 100)
    expect(ok).toBe(false)
    expect(replica.sqls).toEqual([])
  })
})
