// 1回ログイン（または保存）してから10回読み、返した台とステータスを並べる。
// 使い方: node scripts/check.ts session ／ node scripts/check.ts file
const BASE_URL = 'http://127.0.0.1:18080'
const mode = process.argv[2]

async function prepare(): Promise<{ path: string; cookie: string }> {
  if (mode === 'session') {
    const res = await fetch(`${BASE_URL}/login?name=alice`, { method: 'POST' })
    const cookie = res.headers.get('set-cookie')?.split(';')[0] ?? ''
    console.log(`login -> ${res.status} (${res.headers.get('x-instance')})`)
    return { path: '/me', cookie }
  }
  if (mode === 'file') {
    const res = await fetch(`${BASE_URL}/files`, {
      method: 'POST',
      body: 'hello',
    })
    const { id } = (await res.json()) as { id: string }
    console.log(`upload -> ${res.status} (${res.headers.get('x-instance')})`)
    return { path: `/files/${id}`, cookie: '' }
  }
  throw new Error('usage: node scripts/check.ts session|file')
}

const { path, cookie } = await prepare()
const statuses: number[] = []
for (let i = 1; i <= 10; i++) {
  const res = await fetch(`${BASE_URL}${path}`, { headers: { cookie } })
  await res.arrayBuffer()
  statuses.push(res.status)
  console.log(`${i}\t${res.status}\t${res.headers.get('x-instance')}`)
}
console.log(`200: ${statuses.filter((s) => s === 200).length} / 10`)
