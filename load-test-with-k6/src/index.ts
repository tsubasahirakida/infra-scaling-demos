import { serve } from '@hono/node-server'
import pg from 'pg'
import { createApp } from './app.js'
import { createQuery } from './query.js'

// プールの接続の上限。指定しないときの node-postgres の値も10
const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  max: Number(process.env.PGPOOL_MAX ?? 10),
})

const app = createApp(createQuery(pool))

serve({ fetch: app.fetch, port: 8080 }, ({ port }) => {
  console.log(`listening on ${port}`)
})
