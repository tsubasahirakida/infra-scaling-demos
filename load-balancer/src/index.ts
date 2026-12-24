import { serve } from '@hono/node-server'
import pg from 'pg'
import { createApp, type State } from './app.js'
import { createQuery } from './query.js'
import { gracefulShutdown } from './shutdown.js'

const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  max: 10,
})
const state: State = { draining: false }
const app = createApp(createQuery(pool), state)

const server = serve({ fetch: app.fetch, port: 8080 }, ({ port }) => {
  console.log(`listening on ${port}`)
})

// SHUTDOWN で、SIGTERM を受けたときの動きを選ぶ（比べるためのデモ用）
//   none      : 何も登録しない
//   immediate : すぐに終了する
//   graceful  : 順番に止める
const mode = process.env.SHUTDOWN ?? 'graceful'

if (mode === 'immediate') {
  process.on('SIGTERM', () => process.exit(0))
}

if (mode === 'graceful') {
  process.once('SIGTERM', () => {
    console.log('SIGTERM: draining')
    // 止める側の猶予（10秒）より先に、自分で終わる
    setTimeout(() => process.exit(1), 8_000).unref()
    void gracefulShutdown({
      state,
      drainDelayMs: Number(process.env.DRAIN_DELAY_MS ?? 5000),
      closeServer: () =>
        new Promise((resolve, reject) => {
          server.close((error) => (error ? reject(error) : resolve()))
        }),
      closeDb: () => pool.end(),
    }).then(
      () => {
        console.log('closed')
        process.exit(0)
      },
      (error: unknown) => {
        console.error(error)
        process.exit(1)
      },
    )
  })
}
