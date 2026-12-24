// 最小のスクリプト。毎秒10件を10秒だけ送る
import http from 'k6/http'

export const options = {
  scenarios: {
    smoke: {
      executor: 'constant-arrival-rate',
      rate: 10, // timeUnit あたりの件数
      timeUnit: '1s',
      duration: '10s',
      preAllocatedVUs: 20,
    },
  },
}

export default function () {
  http.get('http://127.0.0.1:18080/products?category=category-1')
}
