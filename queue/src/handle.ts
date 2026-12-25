// none：何もしない、mark：送った印を残して見る、key：印に加えて配信側の冪等キーも使う
export type Dedupe = 'none' | 'mark' | 'key'
export type CrashPoint = 'after-send' | 'after-mark'

export type Mailer = {
  marked: (orderId: number) => Promise<boolean>
  send: (orderId: number, idempotencyKey: string | null) => Promise<void>
  mark: (orderId: number) => Promise<void>
  // デモでワーカーを止めるための差し込み口
  crashPoint: (point: CrashPoint) => void
}

// 確認メールの仕事1件分
export async function sendConfirmation(
  mailer: Mailer,
  orderId: number,
  dedupe: Dedupe,
): Promise<void> {
  if (dedupe !== 'none' && (await mailer.marked(orderId))) return
  await mailer.send(orderId, dedupe === 'key' ? `order-${orderId}` : null)
  // ここで止まると、送ったのに印がない
  mailer.crashPoint('after-send')
  if (dedupe !== 'none') await mailer.mark(orderId)
  // ここで止まると、印はあるのに仕事は終わっていない
  mailer.crashPoint('after-mark')
}
