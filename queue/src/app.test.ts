import type pg from 'pg'
import { describe, expect, it } from 'vitest'
import { sendConfirmation, type Dedupe, type Mailer } from './handle.js'
import { claim, complete, fail, MAX_ATTEMPTS } from './jobs.js'
import { placeOrder } from './orders.js'

// プールの代わり。借りた、返した、SQL を順に記録する
function fakePool(failOn?: string, updated = 1) {
  const log: string[] = []
  const run = (sql: string) => {
    log.push(sql.split(' ').slice(0, 3).join(' '))
    if (failOn && sql.startsWith(failOn)) {
      return Promise.reject(new Error('failed'))
    }
    return Promise.resolve({ rows: [{ id: 1 }], rowCount: updated })
  }
  const pool = {
    query: run,
    connect: () =>
      Promise.resolve({ query: run, release: () => log.push('release') }),
  } as unknown as pg.Pool
  return { log, pool }
}

const noWait = () => Promise.resolve()

describe('注文', () => {
  it('確定と仕事の登録は、同じトランザクション', async () => {
    const { log, pool } = fakePool()
    await placeOrder(pool, noWait, true)
    expect(log.slice(1)).toEqual([
      'BEGIN',
      'UPDATE orders SET',
      'INSERT INTO jobs',
      'COMMIT',
      'release',
    ])
  })

  it('仕事を登録できなければ、確定も取り消す', async () => {
    const { log, pool } = fakePool('INSERT INTO jobs')
    await expect(placeOrder(pool, noWait, true)).rejects.toThrow('failed')
    expect(log.slice(-2)).toEqual(['ROLLBACK', 'release'])
  })

  it('pending でない注文は確定せず、仕事も登録しない', async () => {
    const { log, pool } = fakePool(undefined, 0)
    await expect(placeOrder(pool, noWait, true)).rejects.toThrow('not pending')
    expect(log).not.toContain('INSERT INTO jobs')
    expect(log.slice(-2)).toEqual(['ROLLBACK', 'release'])
  })
})

// jobs の1行の代わり。SQL に書かれた条件だけを当てはめて、更新する
function fakeJob() {
  const row = { status: 'ready', attempts: 0 }
  const pool = {
    query: (sql: string, params: unknown[]) => {
      if (sql.includes('attempts = attempts + 1')) {
        row.attempts++
        return Promise.resolve({
          rows: [{ id: '1', order_id: 1, attempts: row.attempts }],
        })
      }
      const skipped =
        (sql.includes("AND status = 'ready'") && row.status !== 'ready') ||
        (sql.includes('AND attempts = $4') && row.attempts !== params[3])
      if (!skipped) {
        row.status = sql.includes("status = 'done'")
          ? 'done'
          : String(params[1])
      }
      return Promise.resolve({ rows: [] })
    },
  } as unknown as pg.Pool
  return { row, pool }
}

async function take(pool: pg.Pool) {
  const job = await claim(pool, 5)
  if (!job) throw new Error('no job')
  return job
}

describe('時間がかかりすぎた仕事の失敗', () => {
  it('遅れた A の失敗は、B が終えた仕事を ready に戻さない', async () => {
    const { row, pool } = fakeJob()
    const a = await take(pool)
    const b = await take(pool) // A の5秒が過ぎて、B が取り出し直す
    await complete(pool, b)
    await fail(pool, a)
    expect(row.status).toBe('done')
  })

  it('B の処理中は、遅れた A の失敗を書かない', async () => {
    const { row, pool } = fakeJob()
    const a = await take(pool)
    await take(pool)
    // A が上限の回数を持っていても、dead にしない
    await fail(pool, { ...a, attempts: MAX_ATTEMPTS })
    expect(row.status).toBe('ready')
  })

  it('取り出した本人の失敗は、上限で dead にする', async () => {
    const { row, pool } = fakeJob()
    let job = await take(pool)
    while (job.attempts < MAX_ATTEMPTS) job = await take(pool)
    await fail(pool, job)
    expect(row.status).toBe('dead')
  })
})

// 送った回数と印を覚える、配信サービスの代わり。
// 冪等キーが同じなら、2回目は受け付けない
function fakeMailer() {
  const sent: string[] = []
  const keys = new Set<string>()
  const marks = new Set<number>()
  let crashAt: string | null = null
  const mailer: Mailer = {
    marked: (id) => Promise.resolve(marks.has(id)),
    mark: (id) => Promise.resolve(void marks.add(id)),
    send: (id, key) => {
      if (key === null || !keys.has(key)) sent.push(`order ${id}`)
      if (key !== null) keys.add(key)
      return Promise.resolve()
    },
    crashPoint: (point) => {
      if (point === crashAt) {
        crashAt = null
        throw new Error('crash')
      }
    },
  }
  return { mailer, sent, crash: (point: string) => (crashAt = point) }
}

// 途中で止まってから、同じ仕事がもう一度渡されたときに、何通になるか
async function mails(dedupe: Dedupe, point: string) {
  const { mailer, sent, crash } = fakeMailer()
  crash(point)
  await expect(sendConfirmation(mailer, 5, dedupe)).rejects.toThrow('crash')
  await sendConfirmation(mailer, 5, dedupe)
  return sent.length
}

describe('2回渡されたとき', () => {
  it.each([
    ['none', 'after-send', 2],
    ['none', 'after-mark', 2],
    ['mark', 'after-mark', 1],
    ['mark', 'after-send', 2],
    ['key', 'after-send', 1],
  ] as const)('%s、%s で停止すると %i 通', async (dedupe, point, count) => {
    expect(await mails(dedupe, point)).toBe(count)
  })
})
