import { serve } from '@hono/node-server'
import pg from 'pg'
import { createApp } from './app.js'
import { createLimiter } from './limit.js'
import { createQuery } from './query.js'

const limit = Number(process.env.LIMIT ?? 0)
const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  max: 10,
  // 接続を借りられるまで待つ上限。0 は待ち続ける
  connectionTimeoutMillis: Number(process.env.PG_CONNECT_TIMEOUT_MS ?? 0),
  // DB に1つの SQL を打ち切らせる時間。指定しなければ打ち切らない
  statement_timeout: Number(process.env.STATEMENT_TIMEOUT_MS ?? 0) || undefined,
})
pool.on('error', (error) => console.log(`db error: ${error.message}`))

// 失敗は1件ずつ出すと多すぎるので、数えて5秒ごとに出す
let errors = 0
setInterval(() => {
  if (errors > 0) console.log(`db errors: ${errors}`)
  errors = 0
}, 5000)

const app = createApp(createQuery(pool), {
  limiter: limit > 0 ? createLimiter(limit) : undefined,
  onError: () => errors++,
})

serve({ fetch: app.fetch, port: 8080 }, ({ port }) => {
  console.log(`listening on ${port} (limit=${limit || 'none'})`)
})
