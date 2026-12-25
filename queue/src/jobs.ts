import type pg from 'pg'

export type Job = { id: string; order_id: number; attempts: number }

// これより多く失敗した仕事は、dead にして取り出さない
export const MAX_ATTEMPTS = 5

// 取り出せる仕事を1件だけ取る。
// run_at を先の時刻にして、leaseSeconds 秒の間はほかのワーカーに見えなくする。
// 終わらせないまま止まったら、時刻が来てから、もう一度取り出される
export async function claim(
  pool: pg.Pool,
  leaseSeconds: number,
): Promise<Job | undefined> {
  const { rows } = await pool.query<Job>(
    `UPDATE jobs
     SET attempts = attempts + 1,
         run_at = now() + make_interval(secs => $1)
     WHERE id = (
       SELECT id FROM jobs
       WHERE status = 'ready' AND run_at <= now()
       ORDER BY run_at, id
       LIMIT 1
       FOR UPDATE SKIP LOCKED
     )
     RETURNING id, order_id, attempts`,
    [leaseSeconds],
  )
  return rows[0]
}

export async function complete(pool: pg.Pool, job: Job): Promise<void> {
  await pool.query(
    `UPDATE jobs SET status = 'done', done_at = now() WHERE id = $1`,
    [job.id],
  )
}

// 失敗したら、回数に応じて間を空けてやり直す。上限に達したら dead に分ける。
// 自分が取り出した回のままのときだけ書く。時間がかかっている間に
// 別のワーカーが取り出し直していたら、何もしない
export async function fail(pool: pg.Pool, job: Job): Promise<void> {
  await pool.query(
    `UPDATE jobs SET status = $2, run_at = now() + make_interval(secs => $3)
     WHERE id = $1 AND status = 'ready' AND attempts = $4`,
    [
      job.id,
      job.attempts >= MAX_ATTEMPTS ? 'dead' : 'ready',
      2 ** job.attempts,
      job.attempts,
    ],
  )
}
