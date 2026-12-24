type Result = { status: number; ms: number }

const slo = {
  latencyMs: 300,
  latencyRatio: 0.95,
  successRatio: 0.999,
}

// この例では、5xx を失敗に数える（時間切れも 504 などの 5xx として記録した想定）
const judge = (results: Result[]) => {
  const succeeded = results.filter((r) => r.status < 500)
  const fast = succeeded.filter((r) => r.ms <= slo.latencyMs)
  const success = succeeded.length / results.length
  // 速く返ったエラーで数字がよくならないように、応答時間は成功したものだけで見る
  const latency = fast.length / succeeded.length
  return { success, latency }
}

const many = (count: number, status: number, ms: number) =>
  Array.from({ length: count }, (): Result => ({ status, ms }))

const results = [...many(9_600, 200, 120), ...many(380, 200, 900), ...many(20, 500, 5)]

const { success, latency } = judge(results)
const percent = (ratio: number) => `${(ratio * 100).toFixed(1)}%`
const mark = (ok: boolean) => (ok ? '合格' : '不合格')

console.log(`成功率          : ${percent(success)} → ${mark(success >= slo.successRatio)}`)
console.log(`300ms 以内の割合: ${percent(latency)} → ${mark(latency >= slo.latencyRatio)}`)
