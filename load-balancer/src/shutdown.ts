import { setTimeout as sleep } from 'node:timers/promises'
import type { State } from './app.js'

type Targets = {
  state: State
  drainDelayMs: number
  closeServer: () => Promise<void>
  closeDb: () => Promise<void>
}

// 止める順番。知らせる → 待つ → 処理中を終える → DB の接続を閉じる
export async function gracefulShutdown({
  state,
  drainDelayMs,
  closeServer,
  closeDb,
}: Targets): Promise<void> {
  state.draining = true
  // 振り分ける側が気づくまで、リクエストは受け続ける
  await sleep(drainDelayMs)
  // 新しい接続を断り、処理中のリクエストが終わるのを待つ
  await closeServer()
  await closeDb()
}
