import { Hono } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import { getCookie, setCookie } from 'hono/cookie'
import type { FileStore } from './files.js'
import type { SessionStore } from './sessions.js'

type Dependencies = {
  instance: string
  sessions: SessionStore
  files: FileStore
}

export function createApp({ instance, sessions, files }: Dependencies): Hono {
  const app = new Hono()

  // どの台が返したかを、ヘッダーで分かるようにする
  app.use(async (c, next) => {
    await next()
    c.header('x-instance', instance)
  })

  app.get('/healthz', (c) => c.text('ok'))

  app.post('/login', async (c) => {
    const name = c.req.query('name')
    if (!name) return c.json({ error: 'name is required' }, 400)
    const id = await sessions.create(name)
    setCookie(c, 'sid', id, {
      httpOnly: true,
      sameSite: 'Lax',
      path: '/',
      maxAge: 3600,
      // 手元は http なので付けていない。本番は secure: true にする
    })
    return c.json({ name })
  })

  app.get('/me', async (c) => {
    const id = getCookie(c, 'sid')
    const name = id ? await sessions.find(id) : null
    if (name === null) return c.json({ error: 'unauthorized' }, 401)
    return c.json({ name })
  })

  app.post('/files', bodyLimit({ maxSize: 1024 * 1024 }), async (c) => {
    const id = await files.save(await c.req.text())
    return c.json({ id }, 201)
  })

  app.get('/files/:id', async (c) => {
    const content = await files.read(c.req.param('id'))
    if (content === null) return c.json({ error: 'not found' }, 404)
    return c.text(content)
  })

  return app
}
