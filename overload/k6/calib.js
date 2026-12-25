// 守りなしの限界を測る。VUS 人が、返事を受けたらすぐ次を送るのを15秒
import http from 'k6/http'

export const options = {
  scenarios: {
    max: {
      executor: 'constant-vus',
      vus: Number(__ENV.VUS ?? 8),
      duration: '15s',
    },
  },
}

export default function () {
  const category = Math.floor(Math.random() * 20) + 1
  http.get(`http://127.0.0.1:18080/categories/category-${category}/stats`)
}

export function handleSummary(data) {
  const rate = data.metrics.http_reqs.values.rate.toFixed(1)
  const p95 = data.metrics.http_req_duration.values['p(95)'].toFixed(0)
  return { stdout: `返した量 ${rate}件/秒、p95 ${p95}ms\n` }
}
