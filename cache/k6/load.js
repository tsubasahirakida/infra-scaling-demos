// 同じ量を50秒かけ続ける。温める10秒の後、RATE 件/秒
// 使い方: k6 run k6/load.js                        （売れ筋ランキング）
//         k6 run -e TARGET=list -e RATE=2000 k6/load.js （商品一覧）
import http from 'k6/http'

const TARGET = __ENV.TARGET ?? 'ranking'
const RATE = Number(__ENV.RATE ?? 100)

export const options = {
  scenarios: {
    warmup: {
      executor: 'constant-arrival-rate',
      rate: 10,
      timeUnit: '1s',
      duration: '10s',
      preAllocatedVUs: 20,
    },
    load: {
      executor: 'constant-arrival-rate',
      startTime: '10s',
      rate: RATE,
      timeUnit: '1s',
      duration: '50s',
      preAllocatedVUs: 200,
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
  const path =
    TARGET === 'list'
      ? `/products?category=category-${Math.floor(Math.random() * 20) + 1}`
      : '/ranking'
  http.get(`http://127.0.0.1:18080${path}`, {
    tags: { name: TARGET },
    timeout: '10s',
  })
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
    stdout: `requests ${result.requests}, failed ${(result.failedRate * 100).toFixed(1)}%, p95 ${result.p95.toFixed(1)}ms, dropped ${result.dropped}\n`,
    [__ENV.OUT ?? 'results/load.json']: JSON.stringify(result),
  }
}
