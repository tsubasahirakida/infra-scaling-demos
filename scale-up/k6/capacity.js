// 処理しきれない量を30秒かけ続けて、毎秒何件返せるかを測る
// 使い方: k6 run -e TARGET=similar -e RATE=600 k6/capacity.js
import http from 'k6/http'
import { getProducts } from './list.js'

const TARGET = __ENV.TARGET ?? 'list'
const RATE = Number(__ENV.RATE ?? 600)
const SECONDS = 30
const VUS = Number(__ENV.VUS ?? 50)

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
      duration: `${SECONDS}s`,
      preAllocatedVUs: VUS,
      // 時間が来たら打ち切る。30秒の内に返った分だけを数える
      gracefulStop: '0s',
    },
  },
  // 合否の条件ではなく、温める分を除いた値を結果に出すための指定
  thresholds: {
    'http_reqs{scenario:load,expected_response:true}': ['count>=0'],
    'http_req_failed{scenario:load}': ['rate>=0'],
  },
}

export default function () {
  if (TARGET === 'similar') {
    const id = Math.floor(Math.random() * 20000) + 1
    http.get(`http://127.0.0.1:18080/products/${id}/similar`, {
      tags: { name: 'similar' },
      timeout: '10s',
    })
  } else {
    getProducts()
  }
}

export function handleSummary(data) {
  const count =
    data.metrics['http_reqs{scenario:load,expected_response:true}'].values.count
  const failed = data.metrics['http_req_failed{scenario:load}'].values.rate
  const result = { returnedPerSecond: count / SECONDS, failedRate: failed }
  return {
    stdout: `returned ${result.returnedPerSecond.toFixed(1)} req/s, failed ${(failed * 100).toFixed(2)}%\n`,
    [__ENV.OUT ?? 'results/capacity.json']: JSON.stringify(result),
  }
}
