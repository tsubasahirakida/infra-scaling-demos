import { serve } from '@hono/node-server'
import pg from 'pg'
import { createApp } from './app.js'
import { createCache } from './cache.js'
import { createQuery } from './query.js'
import { createStore } from './valkey.js'

const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  max: Number(process.env.PGPOOL_MAX ?? 10),
})

const { store, client } = createStore(
  process.env.VALKEY_URL ?? 'redis://valkey:6379',
)

// 失敗は1件ずつ出すと多すぎるので、数えて5秒ごとに出す
let errors = 0
const onError = () => errors++
client.on('error', onError)
setInterval(() => {
  if (errors > 0) console.log(`cache errors: ${errors}`)
  errors = 0
}, 5000)

// CACHE=off：キャッシュなし、on：あり、coalesce：あり＋作り直しをまとめる
const mode = process.env.CACHE ?? 'coalesce'
const ttlMs = Number(process.env.TTL_MS ?? 10_000)
const cache = createCache(store, {
  ttlMs,
  coalesce: mode === 'coalesce',
  onError,
})

const app = createApp(createQuery(pool), {
  ranking: mode === 'off' ? undefined : cache,
  // 一覧のキャッシュは、比べるときだけ LIST_CACHE=1 で付ける
  list: process.env.LIST_CACHE === '1' ? cache : undefined,
  onRankingQuery: () => console.log('ranking query'),
})

serve({ fetch: app.fetch, port: 8080 }, ({ port }) => {
  console.log(`listening on ${port} (cache=${mode})`)
})
