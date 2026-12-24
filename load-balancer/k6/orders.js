// 毎秒50件を30秒送り、失敗した数を数える。METHOD=GET で読み取りに変える
import http from 'k6/http'
import { Counter } from 'k6/metrics'

// 失敗の内訳：返事が 500 番台だったか、返事がないまま接続が切れたか
const serverErrors = new Counter('server_errors')
const noResponse = new Counter('no_response')

const METHOD = __ENV.METHOD ?? 'POST'
const PATH = METHOD === 'POST' ? '/orders' : '/slow'

export const options = {
  scenarios: {
    load: {
      executor: 'constant-arrival-rate',
      rate: 50,
      timeUnit: '1s',
      duration: '30s',
      preAllocatedVUs: 100,
    },
  },
  thresholds: {
    http_req_failed: ['rate>=0'],
  },
}

export default function () {
  const res = http.request(METHOD, `http://127.0.0.1:18080${PATH}`, null, {
    timeout: '10s',
  })
  if (res.status >= 500) serverErrors.add(1)
  if (res.status === 0) noResponse.add(1)
}

export function handleSummary(data) {
  const result = {
    requests: data.metrics.http_reqs.values.count,
    // http_req_failed の passes は「失敗した数」
    failed: data.metrics.http_req_failed.values.passes,
    // 1件もなければ、その指標は出てこない
    serverErrors: data.metrics.server_errors?.values.count ?? 0,
    noResponse: data.metrics.no_response?.values.count ?? 0,
    dropped: data.metrics.dropped_iterations?.values.count ?? 0,
    maxMs: Math.round(data.metrics.http_req_duration.values.max),
  }
  return {
    stdout: `requests ${result.requests}, failed ${result.failed} (5xx ${result.serverErrors}, no response ${result.noResponse}), dropped ${result.dropped}, max ${result.maxMs}ms\n`,
    [__ENV.OUT ?? 'results/orders.json']: JSON.stringify(result),
  }
}
