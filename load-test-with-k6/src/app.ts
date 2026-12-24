import { Hono } from 'hono'
import type { Query } from './query.js'
import { similarProducts } from './similar.js'

type Product = {
  id: number
  name: string
  category: string
  price: number
  created_at: Date
}
type Order = { id: number; created_at: Date }
type Item = { product_id: number; name: string; quantity: number }

const COLUMNS = 'id, name, category, price, created_at'

function parseId(value: string): number | null {
  return /^[1-9]\d{0,8}$/.test(value) ? Number(value) : null
}

export function createApp(query: Query): Hono {
  const app = new Hono()

  app.get('/healthz', (c) => c.text('ok'))

  // カテゴリーの新しい商品20件
  app.get('/products', async (c) => {
    const category = c.req.query('category')
    if (!category) return c.json({ error: 'category is required' }, 400)
    const products = await query<Product>(
      `SELECT ${COLUMNS} FROM products
       WHERE category = $1
       ORDER BY created_at DESC, id DESC
       LIMIT 20`,
      [category],
    )
    return c.json({ products })
  })

  app.get('/products/:id', async (c) => {
    const id = parseId(c.req.param('id'))
    if (id === null) return c.json({ error: 'invalid id' }, 400)
    const [product] = await query<Product>(
      `SELECT ${COLUMNS} FROM products WHERE id = $1`,
      [id],
    )
    if (!product) return c.json({ error: 'not found' }, 404)
    return c.json({ product })
  })

  app.get('/products/:id/similar', (c) => {
    const id = parseId(c.req.param('id'))
    if (id === null) return c.json({ error: 'invalid id' }, 400)
    return c.json({ similar: similarProducts(id) })
  })

  // 注文履歴20件と明細。注文ごとに SQL を1回出している（N+1）
  app.get('/users/:id/orders', async (c) => {
    const userId = parseId(c.req.param('id'))
    if (userId === null) return c.json({ error: 'invalid id' }, 400)
    const orders = await query<Order>(
      `SELECT id, created_at FROM orders
       WHERE user_id = $1
       ORDER BY created_at DESC, id DESC
       LIMIT 20`,
      [userId],
    )
    const result = []
    for (const order of orders) {
      const items = await query<Item>(
        `SELECT oi.product_id, p.name, oi.quantity
         FROM order_items AS oi
         JOIN products AS p ON p.id = oi.product_id
         WHERE oi.order_id = $1
         ORDER BY oi.product_id`,
        [order.id],
      )
      result.push({ ...order, items })
    }
    return c.json({ orders: result })
  })

  return app
}
