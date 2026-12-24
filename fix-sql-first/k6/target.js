// 目標の試験：毎秒100件で、95% が 300ms 以内、成功率 99.9% 以上か
import { getProducts } from './list.js'

export const options = {
  scenarios: {
    // 温めるための10秒。判定には入れない
    warmup: {
      executor: 'constant-arrival-rate',
      rate: 10,
      timeUnit: '1s',
      duration: '10s',
      preAllocatedVUs: 20,
    },
    target: {
      executor: 'constant-arrival-rate',
      startTime: '10s',
      rate: 100,
      timeUnit: '1s',
      duration: '50s',
      preAllocatedVUs: 200,
    },
  },
  thresholds: {
    'http_req_duration{scenario:target,expected_response:true}': ['p(95)<=300'],
    'http_req_failed{scenario:target}': ['rate<=0.001'],
    // 予定の量を送れていなければ、不合格にする
    'dropped_iterations{scenario:target}': ['count==0'],
  },
}

export default function () {
  getProducts()
}
