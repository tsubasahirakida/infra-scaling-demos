import { Hono } from 'hono'

export function createApp(placeOrder: () => Promise<number>): Hono {
  const app = new Hono()

  app.get('/healthz', (c) => c.text('ok'))

  app.post('/orders', async (c) => {
    try {
      return c.json({ id: await placeOrder() }, 201)
    } catch (error) {
      // 何が起きたかを数えられるように、1件ずつ記録する
      const message = error instanceof Error ? error.message : String(error)
      console.log(`db error: ${message}`)
      return c.json({ error: 'unavailable' }, 503)
    }
  })

  return app
}
