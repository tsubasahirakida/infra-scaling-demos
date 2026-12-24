// 商品一覧を1回呼ぶ。試験のスクリプトで共通に使う
import http from 'k6/http'
import { check } from 'k6'

const BASE_URL = 'http://127.0.0.1:18080'

// 失敗に数えるのは、500番台と時間切れ。404 などの 4xx は失敗にしない
// （指定しないと、k6 は 200〜399 以外をすべて失敗に数える）
http.setResponseCallback(http.expectedStatuses({ min: 200, max: 499 }))

export function getProducts(tags = {}) {
  // 同じ値ばかりだと実際より有利になるので、20種類から毎回選ぶ
  const category = `category-${Math.floor(Math.random() * 20) + 1}`
  const res = http.get(`${BASE_URL}/products?category=${category}`, {
    tags: { name: 'list', ...tags },
    timeout: '10s', // 10秒返事がなければ時間切れ（失敗）
  })
  check(res, { 'status is 200': (r) => r.status === 200 })
}
