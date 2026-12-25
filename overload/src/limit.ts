import type { MiddlewareHandler } from 'hono'

export type Priority = 'high' | 'low'

// 受け付けたら、終わったときに呼ぶ関数を返す。満員なら undefined
export type Limiter = (priority: Priority) => (() => void) | undefined

// 同時に処理する数の上限。優先度の低いものは、上限の半分まで埋まったら断る
export function createLimiter(max: number): Limiter {
  let inflight = 0
  return (priority) => {
    const allowed = priority === 'high' ? max : Math.floor(max / 2)
    if (inflight >= allowed) return undefined
    inflight++
    return () => {
      inflight--
    }
  }
}

// 満員なら、待たせずにすぐ 503 を返す
export function shed(
  limiter: Limiter,
  priority: Priority = 'high',
): MiddlewareHandler {
  return async (c, next) => {
    const release = limiter(priority)
    if (!release) {
      c.header('Retry-After', '1')
      return c.json({ error: 'busy' }, 503)
    }
    try {
      await next()
    } finally {
      release()
    }
  }
}
