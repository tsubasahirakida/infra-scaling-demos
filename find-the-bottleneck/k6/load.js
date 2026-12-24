// 調べるための負荷：同じ量を50秒かけ続ける
// 使い方: k6 run -e TARGET=similar k6/load.js
import http from 'k6/http'
import { getProducts } from './list.js'

const TARGET = __ENV.TARGET ?? 'list'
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
  // 合否の条件ではなく、温める分を除いた値を結果に表示するための指定
  thresholds: {
    'http_reqs{scenario:load}': ['count>=0'],
    'http_req_duration{scenario:load,expected_response:true}': ['p(95)>=0'],
    'dropped_iterations{scenario:load}': ['count>=0'],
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
