import { setTimeout as sleep } from 'node:timers/promises'
import type pg from 'pg'

// メール配信サービスの代わり。約300ミリ秒待って、受け付けた記録を残す。
// 同じ冪等キーを2回受け取ったら、2回目は何もしない
export async function sendMail(
  pool: pg.Pool,
  orderId: number,
  idempotencyKey: string | null = null,
): Promise<void> {
  await sleep(300)
  await pool.query(
    `INSERT INTO mails (order_id, idempotency_key) VALUES ($1, $2)
     ON CONFLICT (idempotency_key) DO NOTHING`,
    [orderId, idempotencyKey],
  )
}
