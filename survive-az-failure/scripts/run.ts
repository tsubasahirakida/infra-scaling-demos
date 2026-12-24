// 必要な台数ごとに、置く台数の表を出す
// node scripts/run.ts
import { writeFileSync } from 'node:fs'
import { spread, survivors, totalTasks } from '../src/capacity.ts'

const rows = ['必要な台数  AZ  合計  置き方  1つ消えた後  余り']
for (const n of [1, 2, 3, 4, 6, 10]) {
  for (const azs of [2, 3]) {
    const total = totalTasks(n, azs)
    const extra = Math.round(((total - n) / n) * 100)
    rows.push(
      [
        String(n).padStart(6),
        String(azs).padStart(6),
        String(total).padStart(4),
        spread(total, azs).join('+').padStart(7),
        String(survivors(total, azs)).padStart(8),
        `${extra}%`.padStart(8),
      ].join('  '),
    )
  }
}
const out = rows.join('\n') + '\n'
writeFileSync(new URL('../data/capacity.txt', import.meta.url), out)
process.stdout.write(out)
