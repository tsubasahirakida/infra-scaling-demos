// 設定を切り替えながら、アプリまで届いた回数と、返った内容を確かめる
// node scripts/check.ts（負荷はかけない。1件ずつ送る）
import { execFileSync } from 'node:child_process'

const CDN = 'http://127.0.0.1:18081'
const APP = 'http://127.0.0.1:18082'

function compose(args: string[], env: Record<string, string> = {}) {
  execFileSync('docker', ['compose', ...args], {
    env: { ...process.env, ...env },
    stdio: 'ignore',
  })
}

// 覚えた内容を持ち越さないように、毎回コンテナを作り直す
function start(conf: string, privateHeaders: 'on' | 'off' = 'on') {
  compose(['down'])
  compose(['up', '-d', '--wait'], {
    NGINX_CONF: conf,
    PRIVATE_HEADERS: privateHeaders,
  })
}

// コンテナを作り直すので、前の接続を使い回さない
async function get(path: string, user?: string) {
  const headers: Record<string, string> = { Connection: 'close' }
  if (user) headers.Cookie = `user=${user}`
  const res = await fetch(CDN + path, { headers })
  const body = await res.text()
  return { status: res.headers.get('X-Cache-Status') ?? '-', body }
}

async function originCount(path: string) {
  const res = await fetch(`${APP}/stats`, {
    headers: { Connection: 'close' },
  })
  const counts = (await res.json()) as Record<string, number>
  return counts[path] ?? 0
}

// 100人が1回ずつ一覧を見る。広告の目印（utm）は1人ずつ違う
async function hundredVisitors() {
  for (let i = 0; i < 100; i++) {
    await get(`/products?category=books&utm=${i}`, `user${i}`)
  }
  return originCount('/products')
}

console.log('== 公開の一覧：100人が1回ずつ見て、アプリに届いた回数')
for (const conf of ['key-cookie', 'all', 'fixed']) {
  start(conf)
  console.log(`${conf.padEnd(11)}: ${await hundredVisitors()}回`)
}

console.log('\n== キーにクエリがない：books の直後に food を見る')
for (const conf of ['key-missing', 'fixed']) {
  start(conf)
  await get('/products?category=books')
  const food = await get('/products?category=food')
  console.log(`${conf.padEnd(11)}: ${food.body} (${food.status})`)
}

console.log('\n== 個人の応答：alice の直後に bob が /me を開く')
const cases = [
  ['all', 'off'],
  ['all', 'on'],
  ['ignore', 'on'],
  ['fixed', 'off'],
  ['fixed', 'on'],
] as const
for (const [conf, headers] of cases) {
  start(conf, headers)
  await get('/me', 'alice')
  const bob = await get('/me', 'bob')
  console.log(
    `設定 ${conf.padEnd(7)} ヘッダー ${headers.padEnd(4)}: bob への応答 ${bob.body} (${bob.status})`,
  )
}

compose(['down', '-v'])
