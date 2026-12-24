import { describe, expect, it } from 'vitest'
import { createApp } from './app.js'

const alice = { headers: { Cookie: 'user=alice' } }

describe('Cache-Control', () => {
  const app = createApp({ privateHeaders: true })

  it('公開の一覧は、CDN に短く覚えさせる', async () => {
    const res = await app.request('/products?category=books')
    expect(res.headers.get('Cache-Control')).toContain('s-maxage=10')
    expect(res.headers.get('Set-Cookie')).toBeNull()
  })

  it('ハッシュ付きのファイルは長く', async () => {
    const res = await app.request('/assets/app.3f2a9c1b.js')
    expect(res.headers.get('Cache-Control')).toContain('immutable')
  })

  it('個人の応答は private, no-store', async () => {
    const res = await app.request('/me', alice)
    expect(res.headers.get('Cache-Control')).toBe('private, no-store')
    expect(await res.json()).toEqual({ user: 'alice' })
  })

  it('直す前の版は、個人の応答に何も付けない', async () => {
    const before = createApp({ privateHeaders: false })
    const res = await before.request('/me', alice)
    expect(res.headers.get('Cache-Control')).toBeNull()
  })
})
