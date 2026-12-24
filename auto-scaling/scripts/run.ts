// 条件を変えてシミュレーションを実行し、表を出す
import { ramp, simulate, step, type Scenario } from '../src/simulate.ts'

const common = { perTask: 100, durationSeconds: 1800 }
const loads = [
  { name: '60秒目に、400 → 1,200件/秒へ一瞬で3倍', load: step(400, 1200, 60) },
  {
    name: '60秒目から10分かけて、400 → 1,200件/秒',
    load: ramp(400, 1200, 60, 600),
  },
]

const num = (n: number) => Math.round(n).toLocaleString('en-US')

console.log('計算値（実測ではない）。1台は100件/秒まで、という仮定')
for (const { name, load } of loads) {
  console.log(`\n${name}`)
  console.log('目標  立ち上がり  最初の台数  あふれた件数  足りない時間')
  for (const delaySeconds of [109, 386]) {
    for (const target of [0.5, 0.6, 0.8]) {
      const s: Scenario = { ...common, load, target, delaySeconds }
      const r = simulate(s)
      console.log(
        [
          `${target * 100}%`.padStart(4),
          `${delaySeconds}秒`.padStart(8),
          `${r.startTasks}台`.padStart(9),
          num(r.overflow).padStart(12),
          `${num(r.shortSeconds)}秒`.padStart(10),
        ].join('  '),
      )
    }
  }
}
