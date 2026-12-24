// ログインしてから app1 を止め、残りの台で10回読む。最後に app1 を起動し直す。
// 使い方: node scripts/stop-one.ts
import { execSync } from 'node:child_process'

const BASE_URL = 'http://127.0.0.1:18080'
const res = await fetch(`${BASE_URL}/login?name=alice`, { method: 'POST' })
const cookie = res.headers.get('set-cookie')?.split(';')[0] ?? ''
console.log(`login -> ${res.status} (${res.headers.get('x-instance')})`)

execSync('docker compose stop app1', { stdio: 'inherit' })

let ok = 0
for (let i = 1; i <= 10; i++) {
  const started = performance.now()
  const me = await fetch(`${BASE_URL}/me`, { headers: { cookie } })
  await me.arrayBuffer()
  if (me.status === 200) ok++
  console.log(
    `${i}\t${me.status}\t${me.headers.get('x-instance')}\t${Math.round(performance.now() - started)}ms`,
  )
}
console.log(`200: ${ok} / 10`)

execSync('docker compose start app1', { stdio: 'inherit' })
