// results/ の記録を、止め方ごとにまとめる。
// 使い方: node scripts/summarize.ts data/shutdown.json
import { readFileSync, writeFileSync } from 'node:fs'

type Run = {
  requests: number
  failed: number
  serverErrors: number
  noResponse: number
  dropped: number
  maxMs: number
}

const [output] = process.argv.slice(2)
if (!output) throw new Error('usage: node scripts/summarize.ts <output>')

const names = ['none', 'immediate', 'immediate-get', 'graceful', 'deregister']
const result = names.map((name) => {
  const runs = [1, 2, 3].map((round) => {
    const run = JSON.parse(
      readFileSync(`results/${name}-${round}.json`, 'utf8'),
    ) as Run
    const lines = readFileSync(`results/${name}-${round}.lb`, 'utf8')
      .split('\n')
      .filter(Boolean)
    return {
      ...run,
      // nginx が別の台でやり直して、利用者には成功を返した数
      retried: lines.filter((l) => /upstream_status="[^"]*,[^"]*20\d"/.test(l))
        .length,
    }
  })
  return { name, runs }
})

writeFileSync(output, `${JSON.stringify(result, null, 2)}\n`)
for (const { name, runs } of result) {
  console.log(
    `${name}\tfailed ${runs.map((r) => r.failed).join(', ')}\t5xx ${runs.map((r) => r.serverErrors).join(', ')}\tno response ${runs.map((r) => r.noResponse).join(', ')}\tretried ${runs.map((r) => r.retried).join(', ')}\trequests ${runs.map((r) => r.requests).join(', ')}\tmax ${runs.map((r) => r.maxMs).join(', ')}ms`,
  )
}
