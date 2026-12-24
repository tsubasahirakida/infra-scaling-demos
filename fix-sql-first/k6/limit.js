// 限界を探す試験：毎秒の到着数を、階段のように上げる
import exec from 'k6/execution'
import { getProducts } from './list.js'

const STEPS = (__ENV.STEPS ?? '10,20,30,40,50,60,80').split(',').map(Number)
const STEP_SECONDS = Number(__ENV.STEP_SECONDS ?? 8)

export const options = {
  scenarios: {
    warmup: {
      executor: 'constant-arrival-rate',
      rate: 10,
      timeUnit: '1s',
      duration: '10s',
      preAllocatedVUs: 20,
    },
    limit: {
      executor: 'ramping-arrival-rate',
      startTime: '10s',
      startRate: STEPS[0],
      timeUnit: '1s',
      // 0秒で次の量に切り替えて、STEP_SECONDS 秒そのまま保つ
      stages: STEPS.flatMap((rate) => [
        { target: rate, duration: '0s' },
        { target: rate, duration: `${STEP_SECONDS}s` },
      ]),
      preAllocatedVUs: 200,
    },
  },
}

export default function () {
  if (exec.scenario.name === 'warmup') {
    getProducts()
    return
  }
  // いま何段目かを、経過時間から求めてタグに付ける
  const elapsed = (Date.now() - exec.scenario.startTime) / 1000
  const index = Math.min(Math.floor(elapsed / STEP_SECONDS), STEPS.length - 1)
  getProducts({ step: String(STEPS[index]) })
}
