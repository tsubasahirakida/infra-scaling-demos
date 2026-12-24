import { describe, expect, it } from 'vitest'
import { createApp } from './app.js'
import type { Query } from './query.js'

// DB の代わり。送られた SQL を覚えて、決めた行を返す
function fakeDb(rows: (sql: string) => object[]) {
  const calls: string[] = []
  const query: Query = <Row extends object>(sql: string) => {
    calls.push(sql)
    return Promise.resolve(rows(sql) as Row[])
  }
  return { calls, app: createApp(query) }
}

describe('shop API', () => {
  it('category がない一覧は 400', async () => {
    const { app, calls } = fakeDb(() => [])
    const res = await app.request('/products')
    expect(res.status).toBe(400)
    expect(calls).toHaveLength(0)
  })

  it('商品がなければ 404', async () => {
    const { app } = fakeDb(() => [])
    expect((await app.request('/products/1')).status).toBe(404)
    expect((await app.request('/products/abc')).status).toBe(400)
  })

  it('似た商品を5件返し、DB は使わない', async () => {
    const { app, calls } = fakeDb(() => [])
    const res = await app.request('/products/1/similar')
    const body = (await res.json()) as { similar: number[] }
    expect(body.similar).toHaveLength(5)
    expect(body.similar).not.toContain(1)
    expect(calls).toHaveLength(0)
  })

  it('注文履歴は、注文が何件でも SQL は2回', async () => {
    const orders = [{ id: 1 }, { id: 2 }, { id: 3 }]
    const items = [{ order_id: 2, product_id: 10 }]
    const { app, calls } = fakeDb((sql) =>
      sql.includes('FROM orders') ? orders : items,
    )
    const res = await app.request('/users/1/orders')
    const body = (await res.json()) as { orders: { items: object[] }[] }
    expect(calls).toHaveLength(2)
    expect(body.orders.map((o) => o.items.length)).toEqual([0, 1, 0])
  })
})
