import type { Query } from './query.js'

// LSN（WAL の中の位置）の形。例：0/3000148
export const isLsn = (value: string): boolean =>
  /^[0-9A-F]{1,8}\/[0-9A-F]{1,8}$/.test(value)

// レプリカが lsn の位置まで反映するのを待つ。間に合わなければ false
export async function waitForReplay(
  replica: Query,
  lsn: string,
  timeoutMs: number,
): Promise<boolean> {
  // WAIT には $1 の形の値を渡せないので、形を確かめてから文字列に入れる
  if (!isLsn(lsn)) return false
  const rows = await replica<{ status: string }>(
    `WAIT FOR LSN '${lsn}' WITH (TIMEOUT '${Math.round(timeoutMs)}ms', NO_THROW)`,
    [],
  )
  return rows[0]?.status === 'success'
}
