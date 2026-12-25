import { Hono } from 'hono'
import { shed, type Limiter } from './limit.js'
import type { Query } from './query.js'

type Stats = { count: number; average: number; lowest: number; highest: number }
type Product = { id: number; name: string; price: number }

export type Options = {
  // 指定しなければ、いくつでも受け付ける
  limiter?: Limiter
  onError?: (error: unknown) => void
}

export function createApp(query: Query, options: Options = {}): Hono {
  const { limiter = () => () => {}, onError } = options
  const app = new Hono()

  // ヘルスチェックは断らない。断ると、混んでいるだけの台が外される
  app.get('/healthz', (c) => c.text('ok'))

  // カテゴリーの価格の集計。約3万行を読むので、インデックスがあっても軽くない
  app.get('/categories/:name/stats', shed(limiter), async (c) => {
    const [stats] = await query<Stats>(
      `SELECT count(*)::int AS count, round(avg(price))::int AS average,
              min(price) AS lowest, max(price) AS highest
       FROM products
       WHERE category = $1`,
      [c.req.param('name')],
    )
    return c.json(stats)
  })

  // おすすめ欄。なくても買い物はできるので、混んできたら先に断る
  app.get('/categories/:name/recommended', shed(limiter, 'low'), async (c) => {
    const products = await query<Product>(
      `SELECT id, name, price FROM products
       WHERE category = $1
       ORDER BY created_at DESC, id DESC
       LIMIT 5`,
      [c.req.param('name')],
    )
    return c.json({ products })
  })

  app.onError((error, c) => {
    onError?.(error)
    // 時間切れなどは、混雑として返す
    return c.json({ error: 'unavailable' }, 503)
  })

  return app
}
