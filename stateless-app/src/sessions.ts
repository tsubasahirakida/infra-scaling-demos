import { randomBytes } from 'node:crypto'
import type { Query } from './query.js'

// ログインの簡易版。名前を覚えるだけで、本人の確認はしない
export type SessionStore = {
  create(userName: string): Promise<string>
  find(id: string): Promise<string | null>
}

const newId = () => randomBytes(32).toString('base64url')

// 直す前：アプリのメモリに置く。ほかの台からは見えない
export function memorySessions(): SessionStore {
  const sessions = new Map<string, string>()
  return {
    create(userName) {
      const id = newId()
      sessions.set(id, userName)
      return Promise.resolve(id)
    },
    find(id) {
      return Promise.resolve(sessions.get(id) ?? null)
    },
  }
}

// 直した後：DB に置く。どの台からも同じ表を読む
export function dbSessions(query: Query): SessionStore {
  return {
    async create(userName) {
      const id = newId()
      await query(
        `INSERT INTO sessions (id, user_name, expires_at)
         VALUES ($1, $2, now() + interval '1 hour')`,
        [id, userName],
      )
      return id
    },
    async find(id) {
      const [row] = await query<{ user_name: string }>(
        'SELECT user_name FROM sessions WHERE id = $1 AND expires_at > now()',
        [id],
      )
      return row?.user_name ?? null
    },
  }
}
