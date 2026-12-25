import { describe, expect, it } from 'vitest'
import { createApp } from './app.js'
import { createCache, jitter, type Store } from './cache.js'
import type { Query } from './query.js'

// Valkey の代わり。期限は見ないので、切れた状態は clear() で作る
function fakeStore() {
  const data = new Map<string, string>()
  const store: Store = {
    get: (key) => Promise.resolve(data.get(key) ?? null),
    set: (key, value) => Promise.resolve(void data.set(key, value)),
  }
  return { data, store }
}

const broken: Store = {
  get: () => Promise.reject(new Error('down')),
  set: () => Promise.reject(new Error('down')),
}

// 呼ばれた回数を数える、少し時間のかかる処理
function slowLoad() {
  let calls = 0
  const load = async () => {
    calls++
    await new Promise((resolve) => setTimeout(resolve, 10))
    return 'value'
  }
  return { load, calls: () => calls }
}

const run = (
  remember: ReturnType<typeof createCache>,
  load: () => Promise<string>,
) => Promise.all(Array.from({ length: 50 }, () => remember('k', load)))

describe('キャッシュ', () => {
  it('まとめないと、同時に外れた数だけ作り直す', async () => {
    const { store } = fakeStore()
    const { load, calls } = slowLoad()
    await run(createCache(store, { ttlMs: 1000, coalesce: false }), load)
    expect(calls()).toBe(50)
  })

  it('まとめると、同時に外れても作り直しは1回', async () => {
    const { data, store } = fakeStore()
    const { load, calls } = slowLoad()
    const remember = createCache(store, { ttlMs: 1000, coalesce: true })
    expect(new Set(await run(remember, load))).toEqual(new Set(['value']))
    expect(calls()).toBe(1)
    // 切れた後は、また1回だけ
    data.clear()
    await run(remember, load)
    expect(calls()).toBe(2)
  })

  it('キャッシュが止まっていても、値は返す', async () => {
    const { load, calls } = slowLoad()
    const remember = createCache(broken, { ttlMs: 1000, coalesce: false })
    expect(await remember('k', load)).toBe('value')
    expect(calls()).toBe(1)
  })

  it('作り直しに失敗しても、次の呼び出しはやり直す', async () => {
    const { store } = fakeStore()
    const remember = createCache(store, { ttlMs: 1000, coalesce: true })
    await expect(
      remember('k', () => Promise.reject(new Error('db'))),
    ).rejects.toThrow('db')
    expect(await remember('k', () => Promise.resolve('ok'))).toBe('ok')
  })

  it('期限のばらつきは、最大10%短くする', () => {
    expect(jitter(10_000, 0)).toBe(10_000)
    expect(jitter(10_000, 1)).toBe(9_000)
  })

  it('一覧はカテゴリーごとに別のキーにする', async () => {
    const { data, store } = fakeStore()
    const query: Query = <Row extends object>() => Promise.resolve([] as Row[])
    const app = createApp(query, {
      list: createCache(store, { ttlMs: 1000, coalesce: true }),
    })
    await app.request('/products?category=category-1')
    await app.request('/products?category=category-2')
    expect([...data.keys()]).toEqual([
      'products:category-1',
      'products:category-2',
    ])
  })
})
