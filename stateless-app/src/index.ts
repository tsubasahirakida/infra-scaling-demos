import { hostname, tmpdir } from 'node:os'
import { join } from 'node:path'
import { serve } from '@hono/node-server'
import pg from 'pg'
import { createApp } from './app.js'
import { localFiles } from './files.js'
import { createQuery } from './query.js'
import { dbSessions, memorySessions } from './sessions.js'

// SESSION_STORE=db で、セッションの置き場所を DB にする
const sessions =
  process.env.SESSION_STORE === 'db'
    ? dbSessions(
        createQuery(
          new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 10 }),
        ),
      )
    : memorySessions()

const app = createApp({
  instance: hostname(),
  sessions,
  files: localFiles(join(tmpdir(), 'uploads')),
})

serve({ fetch: app.fetch, port: 8080 }, ({ port }) => {
  console.log(`listening on ${port}`)
})
