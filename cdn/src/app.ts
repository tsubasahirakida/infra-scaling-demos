import { Hono } from 'hono'
import { getCookie } from 'hono/cookie'

// 商品はメモリに置く。この章で数えるのは、アプリまで届いた回数だけ
const PRODUCTS: Record<string, string[]> = {
  books: ['設計の本', '運用の本'],
  food: ['りんご', 'みかん'],
}

export type Options = {
  /** 個人の応答に Cache-Control: private, no-store を付けるか */
  privateHeaders: boolean
}

export function createApp({ privateHeaders }: Options): Hono {
  const app = new Hono()
  const counts: Record<string, number> = {}

  app.get('/healthz', (c) => c.text('ok'))
  app.get('/stats', (c) => c.json(counts))

  // アプリまで届いた回数を、パスごとに数える
  app.use(async (c, next) => {
    counts[c.req.path] = (counts[c.req.path] ?? 0) + 1
    await next()
  })

  // 全員に同じ答えを返す一覧。CDN には10秒、ブラウザには毎回確かめさせる
  app.get('/products', (c) => {
    const category = c.req.query('category') ?? 'books'
    c.header(
      'Cache-Control',
      'public, max-age=0, s-maxage=10, stale-while-revalidate=30',
    )
    return c.json({ category, items: PRODUCTS[category] ?? [] })
  })

  // 名前に内容の印（ハッシュ）が付いたファイルは、中身が変わらないので長く
  app.get('/assets/app.3f2a9c1b.js', (c) => {
    c.header('Cache-Control', 'public, max-age=31536000, immutable')
    c.header('Content-Type', 'text/javascript')
    return c.body('console.log("shop")\n')
  })

  // ログインした人ごとに変わる応答。Cookie の名前を信じるだけの偽のログインで、
  // 本物の認証ではない
  app.get('/me', (c) => {
    const user = getCookie(c, 'user')
    if (!user) return c.json({ error: 'login required' }, 401)
    if (privateHeaders) c.header('Cache-Control', 'private, no-store')
    return c.json({ user })
  })

  return app
}
