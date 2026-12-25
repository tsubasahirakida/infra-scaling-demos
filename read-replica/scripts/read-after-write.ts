// 注文した直後に履歴を読み、その注文が見えるかを数える。読み先の決め方を4通りで比べる
// 使い方: node scripts/read-after-write.ts
const BASE = 'http://127.0.0.1:18080'
const TIMES = 10
const MODES = ['replica', 'primary', 'sticky', 'wait']

type Created = { id: number; lsn: string }
type History = { source: string; items: { id: number }[] }

async function once(read: string, userId: number) {
  const url = `${BASE}/users/${userId}/orders`
  const created = await fetch(url, { method: 'POST' })
  const { id, lsn } = (await created.json()) as Created
  // ブラウザの代わりに、返された Cookie を次のリクエストに付ける
  const cookie = created.headers.get('set-cookie')?.split(';')[0] ?? ''

  const start = performance.now()
  const res = await fetch(`${url}?read=${read}&lsn=${lsn}`, {
    headers: { Cookie: cookie },
  })
  const { source, items } = (await res.json()) as History
  return {
    ms: performance.now() - start,
    source,
    found: items.some((item) => item.id === id),
  }
}

for (const read of MODES) {
  const results = []
  for (let i = 0; i < TIMES; i++) {
    results.push(await once(read, 1 + Math.floor(Math.random() * 10000)))
  }
  const ms = results.map((r) => r.ms).sort((a, b) => a - b)
  const found = results.filter((r) => r.found).length
  const sources = [...new Set(results.map((r) => r.source))].join(',')
  console.log(
    `${read.padEnd(8)} 見えた ${found}/${TIMES}  読み先 ${sources.padEnd(8)} 読み取りの中央値 ${ms[TIMES / 2].toFixed(0)}ms`,
  )
}

export {}
