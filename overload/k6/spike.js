// ふだんの量 → 急に増える → ふだんの量、の順にかけ、1秒ごとに数える
// k6 run -e CLIENT=immediate k6/spike.js
// CLIENT: none（やり直さない）、immediate（すぐやり直す）、backoff（間隔を空けてやり直す）
import http from 'k6/http'
import exec from 'k6/execution'
import { sleep } from 'k6'
import { Counter } from 'k6/metrics'

const CLIENT = __ENV.CLIENT ?? 'immediate'
const BASE = Number(__ENV.BASE ?? 60)
const SPIKE = Number(__ENV.SPIKE ?? 180)
const RETRIES = CLIENT === 'none' ? 0 : 3
const BEFORE = 10
const DURING = 20
const AFTER = 20
const SECONDS = BEFORE + DURING + AFTER

// arrived：利用者の数、attempts：サーバーに送った数（やり直しを含む）、good：時間内に成功した数
const METRICS = ['arrived', 'attempts', 'good']
const counters = Object.fromEntries(METRICS.map((m) => [m, new Counter(m)]))

// 生の記録を残さず、秒ごとの数だけを結果に出すための指定
const thresholds = { dropped_iterations: ['count>=0'] }
for (const m of METRICS) {
  for (let s = 0; s < SECONDS; s++) thresholds[`${m}{sec:${s}}`] = ['count>=0']
}

export const options = {
  scenarios: {
    spike: {
      executor: 'ramping-arrival-rate',
      startRate: BASE,
      timeUnit: '1s',
      preAllocatedVUs: 800,
      gracefulStop: '5s',
      stages: [
        { target: BASE, duration: `${BEFORE}s` },
        { target: SPIKE, duration: '0s' },
        { target: SPIKE, duration: `${DURING}s` },
        { target: BASE, duration: '0s' },
        { target: BASE, duration: `${AFTER}s` },
      ],
    },
  },
  thresholds,
}

function count(metric) {
  const sec = Math.floor((Date.now() - exec.scenario.startTime) / 1000)
  counters[metric].add(1, { sec: String(sec) })
}

export default function () {
  const category = Math.floor(Math.random() * 20) + 1
  const url = `http://127.0.0.1:18080/categories/category-${category}/stats`
  count('arrived')
  for (let retry = 0; ; retry++) {
    count('attempts')
    // 利用者が待てるのは1秒まで
    const res = http.get(url, { timeout: '1s', tags: { name: 'stats' } })
    if (res.status === 200) return count('good')
    if (retry >= RETRIES) return
    // 間隔を 0.2秒、0.4秒、0.8秒と倍にし、0からその値までの乱数だけ待つ
    if (CLIENT === 'backoff') sleep(Math.random() * 0.2 * 2 ** retry)
  }
}

export function handleSummary(data) {
  const series = (m) =>
    Array.from(
      { length: SECONDS },
      (_, s) => data.metrics[`${m}{sec:${s}}`]?.values.count ?? 0,
    )
  const result = {
    base: BASE,
    spike: SPIKE,
    arrived: series('arrived'),
    attempts: series('attempts'),
    good: series('good'),
    dropped: data.metrics.dropped_iterations?.values.count ?? 0,
  }
  const sum = (a) => a.reduce((x, y) => x + y, 0)
  return {
    stdout: `利用者 ${sum(result.arrived)}、送信 ${sum(result.attempts)}、成功 ${sum(result.good)}、dropped ${result.dropped}\n`,
    [__ENV.OUT ?? 'results/spike.json']: JSON.stringify(result),
  }
}
