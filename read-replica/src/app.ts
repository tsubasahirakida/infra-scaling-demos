import { Hono } from 'hono'
import { getCookie, setCookie } from 'hono/cookie'
import type { Query } from './query.js'
import { waitForReplay } from './wait.js'

type Ranked = { id: number; name: string; sold: number }
type Item = { id: number; product_id: number; quantity: number }

export type Options = {
  // 売れ筋ランキングの読み先
  rankingFrom: 'primary' | 'split'
  // 書いた人を primary に向ける秒数
  stickySeconds?: number
  // レプリカが追いつくのを待つ上限
  waitMs?: number
}

export type Dbs = { primary: Query; replica: Query }

export function createApp(dbs: Dbs, options: Options): Hono {
  const { rankingFrom, stickySeconds = 5, waitMs = 3000 } = options
  const app = new Hono()
  let turn = 0

  app.get('/healthz', (c) => c.text('ok'))

  // 重い読み取り。少し古くてよいので、レプリカに回せる
  app.get('/ranking', async (c) => {
    const name =
      rankingFrom === 'split' && turn++ % 2 === 0 ? 'replica' : 'primary'
    const products = await dbs[name]<Ranked>(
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
    c.header('X-DB', name)
    return c.json({ products })
  })

  // 注文する。書き込みは必ず primary
  app.post('/users/:userId/orders', async (c) => {
    const userId = Number(c.req.param('userId'))
    if (!Number.isInteger(userId)) return c.json({ error: 'bad user' }, 400)
    // 注文と明細を1つの SQL で書く。片方だけ残ることはない
    const [order] = await dbs.primary<{ id: number }>(
      `WITH o AS (
         INSERT INTO orders (user_id) VALUES ($1) RETURNING id
       )
       INSERT INTO order_items (order_id, product_id, quantity)
       SELECT id, 1, 1 FROM o
       RETURNING order_id AS id`,
      [userId],
    )
    // この注文を書いた位置。レプリカがここまで進めば、この注文が見える
    const [{ lsn }] = await dbs.primary<{ lsn: string }>(
      'SELECT pg_current_wal_insert_lsn()::text AS lsn',
      [],
    )
    // 書いた人にだけ、しばらく primary を使わせる印
    setCookie(c, 'wrote', '1', { maxAge: stickySeconds, httpOnly: true })
    return c.json({ id: order.id, lsn }, 201)
  })

  // 注文の履歴。read で読み先の決め方を変える（比べるためのデモ用の指定）
  app.get('/users/:userId/orders', async (c) => {
    const userId = Number(c.req.param('userId'))
    if (!Number.isInteger(userId)) return c.json({ error: 'bad user' }, 400)
    const read = c.req.query('read') ?? 'replica'

    let source: keyof Dbs = 'replica'
    if (read === 'primary') source = 'primary'
    if (read === 'sticky' && getCookie(c, 'wrote')) source = 'primary'
    if (read === 'wait') {
      const lsn = c.req.query('lsn') ?? ''
      // 追いつかなければ、primary から読む
      if (!(await waitForReplay(dbs.replica, lsn, waitMs))) source = 'primary'
    }

    const items = await dbs[source]<Item>(
      `SELECT o.id, i.product_id, i.quantity
       FROM (
         SELECT id FROM orders WHERE user_id = $1 ORDER BY id DESC LIMIT 5
       ) AS o
       JOIN order_items AS i ON i.order_id = o.id
       ORDER BY o.id DESC`,
      [userId],
    )
    return c.json({ source, items })
  })

  return app
}
