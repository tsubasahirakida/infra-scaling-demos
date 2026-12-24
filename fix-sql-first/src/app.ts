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
type Item = {
  order_id: number
  product_id: number
  name: string
  quantity: number
}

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

  // 注文履歴20件と明細。明細は、注文の id をまとめて渡して1回で取る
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
    if (orders.length === 0) return c.json({ orders: [] })

    const items = await query<Item>(
      `SELECT oi.order_id, oi.product_id, p.name, oi.quantity
       FROM order_items AS oi
       JOIN products AS p ON p.id = oi.product_id
       WHERE oi.order_id = ANY($1)
       ORDER BY oi.order_id, oi.product_id`,
      [orders.map((order) => order.id)],
    )
    // 明細を注文ごとに振り分ける
    const byOrder = Map.groupBy(items, (item) => item.order_id)
    return c.json({
      orders: orders.map((order) => ({
        ...order,
        // order_id は振り分けに使うだけなので、返事には入れない
        items: (byOrder.get(order.id) ?? []).map((item) => ({
          product_id: item.product_id,
          name: item.name,
          quantity: item.quantity,
        })),
      })),
    })
  })

  return app
}
