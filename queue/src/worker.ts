import { setTimeout as sleep } from 'node:timers/promises'
import pg from 'pg'
import { sendConfirmation, type CrashPoint, type Dedupe } from './handle.js'
import { claim, complete, fail, MAX_ATTEMPTS } from './jobs.js'
import { sendMail } from './mail.js'

// ワーカーも DB につなぐ。台数 × この数が、第9章の接続の数に足される
const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  max: 2,
})
pool.on('error', (error) => console.log(`db error: ${error.message}`))

const leaseSeconds = Number(process.env.LEASE_SECONDS ?? 5)
const dedupe = (process.env.DEDUPE ?? 'key') as Dedupe

let stopping = false
process.once('SIGTERM', () => {
  // 取り出し済みの仕事を終えてから止まる
  stopping = true
})

console.log(`worker started (dedupe=${dedupe})`)

while (!stopping) {
  const job = await claim(pool, leaseSeconds)
  if (!job) {
    await sleep(200) // 仕事がないときは、少し待ってから聞き直す
    continue
  }
  // 何度やっても終わらない仕事（ワーカーを落とすものも含む）は分ける
  if (job.attempts > MAX_ATTEMPTS) {
    await fail(pool, job)
    continue
  }

  // CRASH を指定すると、注文の番号が5の倍数の仕事の1回目で、途中で止まる
  const crashPoint = (point: CrashPoint) => {
    if (
      process.env.CRASH === point &&
      job.attempts === 1 &&
      job.order_id % 5 === 0
    ) {
      console.log(`crash ${point} order=${job.order_id}`)
      process.exit(1)
    }
  }

  try {
    await sendConfirmation(
      {
        marked: async (orderId) => {
          const { rowCount } = await pool.query(
            'SELECT 1 FROM mail_marks WHERE order_id = $1',
            [orderId],
          )
          return rowCount === 1
        },
        send: (orderId, key) => sendMail(pool, orderId, key),
        mark: async (orderId) => {
          await pool.query(
            `INSERT INTO mail_marks (order_id) VALUES ($1)
             ON CONFLICT DO NOTHING`,
            [orderId],
          )
        },
        crashPoint,
      },
      job.order_id,
      dedupe,
    )
    await complete(pool, job)
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    console.log(`job ${job.id} failed: ${message}`)
    await fail(pool, job)
  }
}

await pool.end()
