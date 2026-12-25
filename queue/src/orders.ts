import type pg from 'pg'

// 第9章の直した版：受付を記録 → 決済 → 確定。待つ間は接続を持たない。
// queue が true なら、確定と「メールを送る仕事の登録」を1つのトランザクションにする
export async function placeOrder(
  pool: pg.Pool,
  pay: () => Promise<void>,
  queue: boolean,
): Promise<number> {
  const { rows } = await pool.query<{ id: number }>(
    `INSERT INTO orders (user_id, status) VALUES ($1, 'pending') RETURNING id`,
    [1],
  )
  const id = rows[0].id
  await pay()

  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    // pending の注文だけを確定する。0件なら、仕事も登録せずに取り消す
    const { rowCount } = await client.query(
      `UPDATE orders SET status = 'paid' WHERE id = $1 AND status = 'pending'`,
      [id],
    )
    if (rowCount !== 1) throw new Error(`order ${id} is not pending`)
    if (queue) {
      await client.query('INSERT INTO jobs (order_id) VALUES ($1)', [id])
    }
    await client.query('COMMIT')
    return id
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {})
    throw error
  } finally {
    client.release()
  }
}
