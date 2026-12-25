import { Redis } from 'iovalkey'
import type { Store } from './cache.js'

// Valkey を使う置き場所。止まっているときは、待たずに失敗させる
export function createStore(url: string): { store: Store; client: Redis } {
  const client = new Redis(url, {
    // つながっていない間の命令を、ためずにすぐ失敗させる
    enableOfflineQueue: false,
    // 失敗した命令を、送り直して待たない
    maxRetriesPerRequest: 0,
    // 接続と、1回の命令を待つ時間の上限（ミリ秒）
    connectTimeout: 500,
    commandTimeout: 100,
  })
  const store: Store = {
    get: (key) => client.get(key),
    set: async (key, value, ttlMs) => {
      await client.set(key, value, 'PX', ttlMs)
    },
  }
  return { store, client }
}
