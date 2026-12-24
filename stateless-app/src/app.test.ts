import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createApp } from './app.js'
import { localFiles } from './files.js'
import { memorySessions, type SessionStore } from './sessions.js'

let dir: string
beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), 'stateless-'))
})
afterAll(async () => {
  await rm(dir, { recursive: true })
})

const app = (instance: string, sessions: SessionStore) =>
  createApp({
    instance,
    sessions,
    files: localFiles(join(dir, instance)),
  })

async function login(target: ReturnType<typeof app>) {
  const res = await target.request('/login?name=alice', { method: 'POST' })
  return res.headers.get('set-cookie')?.split(';')[0] ?? ''
}

describe('2台に分かれたとき', () => {
  it('セッションが台ごとだと、別の台では 401', async () => {
    const one = app('app1', memorySessions())
    const two = app('app2', memorySessions())
    const cookie = await login(one)
    expect((await one.request('/me', { headers: { cookie } })).status).toBe(200)
    expect((await two.request('/me', { headers: { cookie } })).status).toBe(401)
  })

  it('セッションの置き場所が同じなら、どの台でも 200', async () => {
    const shared = memorySessions()
    const cookie = await login(app('app1', shared))
    const res = await app('app2', shared).request('/me', {
      headers: { cookie },
    })
    expect(res.status).toBe(200)
  })

  it('ファイルが台ごとだと、別の台では 404', async () => {
    const one = app('app1', memorySessions())
    const two = app('app2', memorySessions())
    const res = await one.request('/files', { method: 'POST', body: 'hello' })
    const { id } = (await res.json()) as { id: string }
    expect(await (await one.request(`/files/${id}`)).text()).toBe('hello')
    expect((await two.request(`/files/${id}`)).status).toBe(404)
  })

  it('決まった形でない id は 404', async () => {
    const res = await app('app1', memorySessions()).request(
      '/files/..%2F..%2Fetc%2Fpasswd',
    )
    expect(res.status).toBe(404)
  })
})
