import type pg from 'pg'
import { describe, expect, it } from 'vitest'
import { createApp } from './app.js'
import { orderInTransaction, orderOutsideTransaction } from './orders.js'

// プールの代わり。借りた、返した、SQL を順に記録する
function fakePool() {
  const log: string[] = []
  const run = (sql: string) => {
    log.push(sql.split(' ')[0])
    return Promise.resolve({ rows: [{ id: 1 }] })
  }
  const pool = {
    query: run,
    connect: () => {
      log.push('borrow')
      return Promise.resolve({
        query: run,
        release: () => log.push('release'),
      })
    },
  } as unknown as pg.Pool
  return { log, pool }
}

describe('注文', () => {
  it('直す前は、決済の間も接続を返さない', async () => {
    const { log, pool } = fakePool()
    await orderInTransaction(pool, () => Promise.resolve(void log.push('pay')))
    expect(log).toEqual([
      'borrow',
      'BEGIN',
      'INSERT',
      'pay',
      'UPDATE',
      'COMMIT',
      'release',
    ])
  })

  it('直した後は、接続を借りたまま決済を待たない', async () => {
    const { log, pool } = fakePool()
    await orderOutsideTransaction(pool, () =>
      Promise.resolve(void log.push('pay')),
    )
    expect(log).toEqual(['INSERT', 'pay', 'UPDATE'])
  })

  it('決済に失敗したら ROLLBACK して接続を返す', async () => {
    const { log, pool } = fakePool()
    await expect(
      orderInTransaction(pool, () => Promise.reject(new Error('declined'))),
    ).rejects.toThrow('declined')
    expect(log.slice(-2)).toEqual(['ROLLBACK', 'release'])
  })

  it('DB に接続できないときは 503', async () => {
    const app = createApp(() => Promise.reject(new Error('too many clients')))
    const res = await app.request('/orders', { method: 'POST' })
    expect(res.status).toBe(503)
  })
})
