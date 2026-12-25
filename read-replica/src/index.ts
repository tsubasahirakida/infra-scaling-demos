import { serve } from '@hono/node-server'
import pg from 'pg'
import { createApp } from './app.js'
import { createQuery } from './query.js'

// 接続先が2つなので、プールも2つ
function createPool(url: string | undefined): pg.Pool {
  const pool = new pg.Pool({ connectionString: url, max: 10 })
  pool.on('error', (error) => console.log(`db error: ${error.message}`))
  return pool
}
const primary = createPool(process.env.PRIMARY_URL)
const replica = createPool(process.env.REPLICA_URL)

const rankingFrom = process.env.RANKING_FROM === 'primary' ? 'primary' : 'split'
const app = createApp(
  { primary: createQuery(primary), replica: createQuery(replica) },
  { rankingFrom },
)

serve({ fetch: app.fetch, port: 8080 }, ({ port }) => {
  console.log(`listening on ${port} (ranking=${rankingFrom})`)
})
