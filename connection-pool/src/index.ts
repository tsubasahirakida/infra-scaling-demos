import { setTimeout as sleep } from 'node:timers/promises'
import { serve } from '@hono/node-server'
import pg from 'pg'
import { createApp } from './app.js'
import { orderInTransaction, orderOutsideTransaction } from './orders.js'

const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  // 1つのプロセスが持つ接続の上限
  max: Number(process.env.PGPOOL_MAX ?? 10),
  // 接続を借りられるまで待つ時間の上限。指定しないと、待ち続ける
  connectionTimeoutMillis: Number(process.env.PG_CONNECT_TIMEOUT_MS ?? 2000),
})
// 使っていない接続が切れたときに、プロセスが落ちないようにする
pool.on('error', (error) => console.log(`db error: ${error.message}`))

const pay = () => sleep(200) // 決済の代わり

// PAY_OUTSIDE_TX=1 で、決済を待つ場所をトランザクションの外にする
const order =
  process.env.PAY_OUTSIDE_TX === '1'
    ? orderOutsideTransaction
    : orderInTransaction

const app = createApp(() => order(pool, pay))

serve({ fetch: app.fetch, port: 8080 }, ({ port }) => {
  console.log(`listening on ${port}`)
})
