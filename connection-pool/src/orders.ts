import type pg from 'pg'

// 決済の代わりに、200ミリ秒待つ関数などを渡す
export type Pay = () => Promise<void>

// 直す前：トランザクションの中で決済を待つ。待つ間も接続を持ち続ける
export async function orderInTransaction(
  pool: pg.Pool,
  pay: Pay,
): Promise<number> {
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const { rows } = await client.query<{ id: number }>(
      `INSERT INTO orders (user_id, status) VALUES ($1, 'pending') RETURNING id`,
      [1],
    )
    const id = rows[0].id
    await pay()
    await client.query(`UPDATE orders SET status = 'paid' WHERE id = $1`, [id])
    await client.query('COMMIT')
    return id
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {})
    throw error
  } finally {
    client.release() // 接続をプールに返す
  }
}

// 直した後：受付を記録 → 決済 → 確定。待つ間は接続を持たない
export async function orderOutsideTransaction(
  pool: pg.Pool,
  pay: Pay,
): Promise<number> {
  // pool.query は、SQL 1回ごとに接続を借りて返す
  const { rows } = await pool.query<{ id: number }>(
    `INSERT INTO orders (user_id, status) VALUES ($1, 'pending') RETURNING id`,
    [1],
  )
  const id = rows[0].id
  // ここで止まると pending のまま残る。後で決済の結果と突き合わせる
  await pay()
  await pool.query(
    `UPDATE orders SET status = 'paid' WHERE id = $1 AND status = 'pending'`,
    [id],
  )
  return id
}
