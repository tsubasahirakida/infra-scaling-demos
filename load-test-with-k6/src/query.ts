import pg from 'pg'

// SQL を1回送って行を受け取る関数。テストでは DB の代わりに偽物を渡す
export type Query = <Row extends object>(
  sql: string,
  params: unknown[],
) => Promise<Row[]>

export function createQuery(pool: pg.Pool): Query {
  return async <Row extends object>(sql: string, params: unknown[]) => {
    const result = await pool.query<Row>(sql, params)
    return result.rows
  }
}
