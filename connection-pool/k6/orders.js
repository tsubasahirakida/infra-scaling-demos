// 注文を一定の量で送る。温める10秒の後、RATE 件/秒を30秒
import http from 'k6/http'

const RATE = Number(__ENV.RATE ?? 600)
const SECONDS = 30

export const options = {
  scenarios: {
    warmup: {
      executor: 'constant-arrival-rate',
      rate: 50,
      timeUnit: '1s',
      duration: '10s',
      preAllocatedVUs: 50,
    },
    load: {
      executor: 'constant-arrival-rate',
      startTime: '10s',
      rate: RATE,
      timeUnit: '1s',
      duration: `${SECONDS}s`,
      preAllocatedVUs: 1500,
    },
  },
  // 合否の条件ではなく、温める分を除いた値を出すための指定
  thresholds: {
    'http_reqs{scenario:load}': ['count>=0'],
    'http_req_failed{scenario:load}': ['rate>=0'],
    'http_req_duration{scenario:load,expected_response:true}': ['p(95)>=0'],
    'dropped_iterations{scenario:load}': ['count>=0'],
  },
}

export default function () {
  http.post('http://127.0.0.1:18080/orders', null, { timeout: '10s' })
}

export function handleSummary(data) {
  const value = (name, key) => data.metrics[name]?.values[key] ?? 0
  const result = {
    requests: value('http_reqs{scenario:load}', 'count'),
    failedRate: value('http_req_failed{scenario:load}', 'rate'),
    p95: value(
      'http_req_duration{scenario:load,expected_response:true}',
      'p(95)',
    ),
    dropped: value('dropped_iterations{scenario:load}', 'count'),
  }
  return {
    stdout: `requests ${result.requests}, failed ${(result.failedRate * 100).toFixed(1)}%, p95 ${result.p95.toFixed(0)}ms, dropped ${result.dropped}\n`,
    [__ENV.OUT ?? 'results/orders.json']: JSON.stringify(result),
  }
}
