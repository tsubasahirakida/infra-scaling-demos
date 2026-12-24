// DB の切り替え（フェイルオーバー）を前提にした接続プール。
// 型を確かめただけで、実際の切り替えでは試していない
import pg from 'pg'

export const createPool = (connectionString: string): pg.Pool => {
  const pool = new pg.Pool({
    connectionString,
    max: 5,
    // 切り替え中に接続を待ち続けない
    connectionTimeoutMillis: 2000,
    // 返事のない接続を待ち続けない
    query_timeout: 5000,
    keepAlive: true,
  })
  // 使っていない接続が切れるとここに届く。受けないとプロセスが落ちる
  pool.on('error', (err) => {
    console.error('idle client error:', err.message)
  })
  return pool
}
