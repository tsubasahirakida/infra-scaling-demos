import { describe, expect, it } from 'vitest'
import { createApp, type State } from './app.js'
import type { Query } from './query.js'
import { gracefulShutdown } from './shutdown.js'

const query: Query = <Row extends object>() =>
  Promise.resolve([{ id: 1 }] as Row[])

describe('止める準備', () => {
  it('ふだんは healthz が 200 で、接続は使い回せる', async () => {
    const app = createApp(query, { draining: false }, 0)
    const res = await app.request('/healthz')
    expect(res.status).toBe(200)
    expect(res.headers.get('connection')).toBeNull()
  })

  it('準備中は healthz が 503。注文は受け、接続を閉じるよう伝える', async () => {
    const app = createApp(query, { draining: true }, 0)
    expect((await app.request('/healthz')).status).toBe(503)
    const res = await app.request('/orders', { method: 'POST' })
    expect(res.status).toBe(201)
    expect(res.headers.get('connection')).toBe('close')
  })

  it('知らせる → サーバーを閉じる → DB を閉じる の順', async () => {
    const state: State = { draining: false }
    const steps: string[] = []
    await gracefulShutdown({
      state,
      drainDelayMs: 0,
      closeServer: () => {
        steps.push(`server draining=${state.draining}`)
        return Promise.resolve()
      },
      closeDb: () => {
        steps.push('db')
        return Promise.resolve()
      },
    })
    expect(steps).toEqual(['server draining=true', 'db'])
  })
})
