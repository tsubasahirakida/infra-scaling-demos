// 売れ筋ランキングに負荷をかける。温める5秒の後、20秒。
// k6 run k6/ranking.js                 （8人が、返事を受けたらすぐ次を送る。返せる量を見る）
// k6 run -e RATE=20 k6/ranking.js      （毎秒20件を送り続ける。p95 を見る）
import http from 'k6/http'
import exec from 'k6/execution'
import { Counter } from 'k6/metrics'

const RATE = Number(__ENV.RATE ?? 0)
const VUS = Number(__ENV.VUS ?? 8)
const SECONDS = 20
const done = new Counter('done')

const load = RATE
  ? {
      executor: 'constant-arrival-rate',
      rate: RATE,
      timeUnit: '1s',
      preAllocatedVUs: 200,
    }
  : { executor: 'constant-vus', vus: VUS }

export const options = {
  scenarios: {
    warmup: { executor: 'constant-vus', vus: 2, duration: '5s' },
    load: {
      ...load,
      startTime: '6s',
      duration: `${SECONDS}s`,
      gracefulStop: '10s',
    },
  },
  // 合否の条件ではなく、温める分を除いた値を出すための指定
  thresholds: {
    'done{scenario:load}': ['count>=0'],
    'http_req_failed{scenario:load}': ['rate>=0'],
    'http_req_duration{scenario:load}': ['p(95)>=0'],
    'dropped_iterations{scenario:load}': ['count>=0'],
  },
}

export default function () {
  const res = http.get('http://127.0.0.1:18080/ranking', { timeout: '5s' })
  // 20秒の間に返せた件数だけを数える
  const inWindow = Date.now() - exec.scenario.startTime <= SECONDS * 1000
  if (res.status === 200 && inWindow) done.add(1)
}

export function handleSummary(data) {
  const value = (name, key) => data.metrics[name]?.values[key] ?? 0
  const result = {
    perSecond: value('done{scenario:load}', 'count') / SECONDS,
    failedRate: value('http_req_failed{scenario:load}', 'rate'),
    p95: value('http_req_duration{scenario:load}', 'p(95)'),
    dropped: value('dropped_iterations{scenario:load}', 'count'),
  }
  return {
    stdout: `返した量 ${result.perSecond.toFixed(1)}件/秒、失敗 ${(result.failedRate * 100).toFixed(1)}%、p95 ${result.p95.toFixed(0)}ms、dropped ${result.dropped}\n`,
    [__ENV.OUT ?? 'results/ranking.json']: JSON.stringify(result),
  }
}
