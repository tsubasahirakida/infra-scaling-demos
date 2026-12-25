import { Hono } from 'hono'

export function createApp(order: () => Promise<number>): Hono {
  const app = new Hono()

  app.get('/healthz', (c) => c.text('ok'))

  app.post('/orders', async (c) => {
    try {
      return c.json({ id: await order() }, 201)
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      console.log(`error: ${message}`)
      return c.json({ error: 'unavailable' }, 503)
    }
  })

  return app
}
