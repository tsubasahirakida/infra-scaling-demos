import { Hono } from 'hono'
import type { Remember } from './cache.js'
import type { Query } from './query.js'

type Product = {
  id: number
  name: string
  category: string
  price: number
  created_at: Date
}
type Ranked = { id: number; name: string; sold: number }

export type Options = {
  // 指定しなければ、キャッシュしない
  ranking?: Remember
  list?: Remember
  onRankingQuery?: () => void
}

const direct: Remember = (_key, load) => load()

export function createApp(query: Query, options: Options = {}): Hono {
  const { ranking = direct, list = direct, onRankingQuery } = options
  const app = new Hono()

  app.get('/healthz', (c) => c.text('ok'))

  // カテゴリーの新しい商品20件（第5章で直したもの）
  app.get('/products', async (c) => {
    const category = c.req.query('category')
    if (!category) return c.json({ error: 'category is required' }, 400)
    // キャッシュのキーには、結果を変える条件を全部入れる
    const products = await list(`products:${category}`, () =>
      query<Product>(
        `SELECT id, name, category, price, created_at FROM products
         WHERE category = $1
         ORDER BY created_at DESC, id DESC
         LIMIT 20`,
        [category],
      ),
    )
    return c.json({ products })
  })

  // 売れ筋の10件。明細の全部の行を集計するので、インデックスでは軽くならない
  app.get('/ranking', async (c) => {
    const products = await ranking('ranking:v1', () => {
      onRankingQuery?.()
      return query<Ranked>(
        `SELECT p.id, p.name, r.sold
         FROM (
           SELECT product_id, sum(quantity)::int AS sold
           FROM order_items
           GROUP BY product_id
           ORDER BY sold DESC, product_id
           LIMIT 10
         ) AS r
         JOIN products AS p ON p.id = r.product_id
         ORDER BY r.sold DESC, p.id`,
        [],
      )
    })
    return c.json({ products })
  })

  return app
}
