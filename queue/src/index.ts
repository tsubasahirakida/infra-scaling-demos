import { setTimeout as sleep } from 'node:timers/promises'
import { serve } from '@hono/node-server'
import pg from 'pg'
import { createApp } from './app.js'
import { sendMail } from './mail.js'
import { placeOrder } from './orders.js'

const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  max: 10,
  connectionTimeoutMillis: 2000,
})
pool.on('error', (error) => console.log(`db error: ${error.message}`))

const pay = () => sleep(200) // 決済の代わり

// MAIL=sync：返事の前にメールを送る。MAIL=queue：仕事を登録して、すぐ返す
const queue = process.env.MAIL !== 'sync'

const app = createApp(async () => {
  const id = await placeOrder(pool, pay, queue)
  if (!queue) await sendMail(pool, id)
  return id
})

serve({ fetch: app.fetch, port: 8080 }, ({ port }) => {
  console.log(`listening on ${port} (mail=${queue ? 'queue' : 'sync'})`)
})
