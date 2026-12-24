// 比較用：人数を決める方式。10人が、返事を受け取るとすぐ次を送る
import { getProducts } from './list.js'

export const options = {
  scenarios: {
    warmup: {
      executor: 'constant-arrival-rate',
      rate: 10,
      timeUnit: '1s',
      duration: '10s',
      preAllocatedVUs: 20,
    },
    closed: {
      executor: 'constant-vus',
      startTime: '10s',
      vus: 10,
      duration: '50s',
    },
  },
  thresholds: {
    'http_req_duration{scenario:closed,expected_response:true}': ['p(95)<=300'],
    'http_reqs{scenario:closed}': ['count>0'],
  },
}

export default function () {
  getProducts()
}
