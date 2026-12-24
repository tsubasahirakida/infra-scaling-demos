import cluster from 'node:cluster'
import { availableParallelism } from 'node:os'
import { startServer } from './server.js'

// 動かすプロセスの数。指定しなければ1つ
const processes = Number(process.env.WEB_CONCURRENCY ?? 1)

if (processes > 1 && cluster.isPrimary) {
  // 親は接続を受けて子に順番に渡すだけで、リクエストは処理しない
  console.log(
    `primary: workers=${processes} availableParallelism=${availableParallelism()}`,
  )
  for (let i = 0; i < processes; i++) cluster.fork()
  // 子が落ちたら、作り直す
  cluster.on('exit', (worker) => {
    console.log(`worker ${worker.process.pid} exited`)
    cluster.fork()
  })
} else {
  startServer()
}
