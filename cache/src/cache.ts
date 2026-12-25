// キャッシュの置き場所。テストでは Valkey の代わりに偽物を渡す
export type Store = {
  get: (key: string) => Promise<string | null>
  set: (key: string, value: string, ttlMs: number) => Promise<void>
}

export type CacheOptions = {
  // 覚えておく時間（ミリ秒）。「何ミリ秒まで古くてよいか」で決める
  ttlMs: number
  // true なら、同じキーの作り直しを1つのプロセスの中で1回にまとめる
  coalesce: boolean
  onError?: (error: unknown) => void
}

export type Remember = <T>(key: string, load: () => Promise<T>) => Promise<T>

// たくさんのキーが同時に切れないように、期限を最大10%短くばらす
export function jitter(ttlMs: number, random = Math.random()): number {
  return Math.round(ttlMs * (1 - random * 0.1))
}

export function createCache(store: Store, options: CacheOptions): Remember {
  // いま作り直している最中のキーと、その結果を待つ Promise
  const inflight = new Map<string, Promise<unknown>>()

  // 作り直して、キャッシュに入れる
  async function rebuild<T>(key: string, load: () => Promise<T>): Promise<T> {
    const value = await load()
    try {
      await store.set(key, JSON.stringify(value), jitter(options.ttlMs))
    } catch (error) {
      options.onError?.(error) // 入れられなくても、値は返せる
    }
    return value
  }

  return async <T>(key: string, load: () => Promise<T>): Promise<T> => {
    let cached: string | null = null
    try {
      cached = await store.get(key)
    } catch (error) {
      // キャッシュが止まっていても、DB から作って返す
      options.onError?.(error)
    }
    if (cached !== null) return JSON.parse(cached) as T

    if (!options.coalesce) return rebuild(key, load)

    // 先に作り始めた人がいれば、その結果を一緒に待つ
    const running = inflight.get(key)
    if (running) return running as Promise<T>
    const promise = rebuild(key, load).finally(() => inflight.delete(key))
    inflight.set(key, promise)
    return promise
  }
}
