// 注文を一定の量で送る。RATE 件/秒を SECONDS 秒
import http from 'k6/http'

const RATE = Number(__ENV.RATE ?? 20)
const SECONDS = Number(__ENV.SECONDS ?? 30)

export const options = {
  scenarios: {
    load: {
      executor: 'constant-arrival-rate',
      rate: RATE,
      timeUnit: '1s',
      duration: `${SECONDS}s`,
      preAllocatedVUs: 100,
    },
  },
  summaryTrendStats: ['med', 'p(95)', 'max'],
}

export default function () {
  http.post('http://127.0.0.1:18080/orders', null, { timeout: '10s' })
}

export function handleSummary(data) {
  const value = (name, key) => data.metrics[name]?.values[key] ?? 0
  const result = {
    requests: value('http_reqs', 'count'),
    failedRate: value('http_req_failed', 'rate'),
    median: value('http_req_duration', 'med'),
    p95: value('http_req_duration', 'p(95)'),
    dropped: value('dropped_iterations', 'count'),
  }
  return {
    stdout: `requests ${result.requests}, failed ${(result.failedRate * 100).toFixed(1)}%, median ${result.median.toFixed(0)}ms, p95 ${result.p95.toFixed(0)}ms\n`,
    [__ENV.OUT ?? 'results/orders.json']: JSON.stringify(result),
  }
}
