import { monitorEventLoopDelay } from 'node:perf_hooks'
import { serve } from '@hono/node-server'
import pg from 'pg'
import { createApp } from './app.js'
import { createQuery } from './query.js'

export function startServer(): void {
  // プールはプロセスごとに作られる。上限もプロセスごと
  const pool = new pg.Pool({
    connectionString: process.env.DATABASE_URL,
    max: Number(process.env.PGPOOL_MAX ?? 10),
  })

  const app = createApp(createQuery(pool))

  // イベントループがどれだけ遅れているかを測る
  const delay = monitorEventLoopDelay()
  delay.enable()

  // 5秒ごとに、プールの状態とイベントループの遅れを1行で出す
  setInterval(() => {
    const p99 = delay.percentile(99) / 1e6 // ナノ秒をミリ秒にする
    console.log(
      `pid=${process.pid} pool total=${pool.totalCount} idle=${pool.idleCount} waiting=${pool.waitingCount} eventloop_p99=${p99.toFixed(0)}ms`,
    )
    delay.reset()
  }, 5000)

  serve({ fetch: app.fetch, port: 8080 }, ({ port }) => {
    console.log(`pid=${process.pid} listening on ${port}`)
  })
}
