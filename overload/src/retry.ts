// 読み取り（GET）を、回数の上限と、間隔を空けてやり直す
const RETRYABLE = [429, 502, 503, 504]

export type RetryOptions = {
  retries?: number
  baseMs?: number
  capMs?: number
  timeoutMs?: number
  random?: () => number
  sleep?: (ms: number) => Promise<void>
  request?: typeof fetch
}

const wait = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms))

export async function getWithRetry(
  url: string,
  options: RetryOptions = {},
): Promise<Response> {
  const {
    retries = 2,
    baseMs = 200,
    capMs = 2000,
    timeoutMs = 1000,
    random = Math.random,
    sleep = wait,
    request = fetch,
  } = options
  for (let n = 0; ; n++) {
    try {
      const res = await request(url, {
        signal: AbortSignal.timeout(timeoutMs),
      })
      if (!RETRYABLE.includes(res.status) || n >= retries) return res
    } catch (error) {
      // 時間切れや接続の失敗
      if (n >= retries) throw error
    }
    // 上限を 200ms、400ms、800ms と倍にし、0からその値までの乱数だけ待つ
    await sleep(random() * Math.min(capMs, baseMs * 2 ** n))
  }
}
