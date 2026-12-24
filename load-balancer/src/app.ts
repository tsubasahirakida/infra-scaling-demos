import { setTimeout as sleep } from 'node:timers/promises'
import { Hono } from 'hono'
import type { Query } from './query.js'

export type State = { draining: boolean }

export function createApp(query: Query, state: State, workMs = 200): Hono {
  const app = new Hono()

  app.use(async (c, next) => {
    await next()
    // 止める準備に入ったら、この接続を使い回さないように伝える
    if (state.draining) c.header('Connection', 'close')
  })

  // DB は見ない。アプリが返事できるかだけを返す
  app.get('/healthz', (c) =>
    state.draining ? c.text('draining', 503) : c.text('ok'),
  )

  // 注文。200ミリ秒の処理（外部との通信の代わり）の後で記録する
  app.post('/orders', async (c) => {
    await sleep(workMs)
    const [order] = await query<{ id: number }>(
      'INSERT INTO orders (user_id) VALUES ($1) RETURNING id',
      [1],
    )
    return c.json({ id: order?.id }, 201)
  })

  // 比較用の、同じだけ時間がかかる読み取り
  app.get('/slow', async (c) => {
    await sleep(workMs)
    return c.json({ ok: true })
  })

  return app
}
