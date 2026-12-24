// オートスケールの遅れを数える、単純な計算モデル。実測でも AWS の動きの再現でもない

export type Scenario = {
  /** 1台が1秒に処理できる件数（仮定） */
  perTask: number
  /** 目標の使用率（0〜1） */
  target: number
  /** 「増やす」と決めてから、新しい台が受け始めるまでの秒数 */
  delaySeconds: number
  /** t 秒目に届く件数（件/秒） */
  load: (t: number) => number
  durationSeconds: number
}

export type Point = {
  t: number
  load: number
  tasks: number
  capacity: number
}

export type Result = {
  startTasks: number
  endTasks: number
  /** 能力を超えて届いた件数の合計（待たされるか、失敗する分） */
  overflow: number
  /** 能力が足りなかった秒数 */
  shortSeconds: number
  points: Point[]
}

// 0.1 の位の誤差で1台多くならないようにしてから切り上げる
const ceil = (n: number) => Math.ceil(n - 1e-9)

export function simulate(s: Scenario): Result {
  const startTasks = ceil(s.load(0) / (s.perTask * s.target))
  let tasks = startTasks
  let pending: { readyAt: number; count: number }[] = []
  let overflow = 0
  let shortSeconds = 0
  const points: Point[] = []

  for (let t = 0; t < s.durationSeconds; t++) {
    // 起動し終わった台を加える
    for (const p of pending) if (p.readyAt <= t) tasks += p.count
    pending = pending.filter((p) => p.readyAt > t)

    const load = s.load(t)
    const capacity = tasks * s.perTask
    points.push({ t, load, tasks, capacity })
    if (load > capacity) {
      overflow += load - capacity
      shortSeconds++
    }

    // CPU の使用率は100%で頭打ちになるので、足りない量そのものは見えない
    const usage = Math.min(1, load / capacity)
    const desired = ceil((tasks * usage) / s.target)
    const planned = tasks + pending.reduce((sum, p) => sum + p.count, 0)
    if (usage > s.target && desired > planned) {
      pending.push({ readyAt: t + s.delaySeconds, count: desired - planned })
    }
  }

  return { startTasks, endTasks: tasks, overflow, shortSeconds, points }
}

/** at 秒目に、一瞬で from から to に増える */
export const step = (from: number, to: number, at: number) => (t: number) =>
  t < at ? from : to

/** at 秒目から seconds 秒かけて、from から to にまっすぐ増える */
export const ramp =
  (from: number, to: number, at: number, seconds: number) => (t: number) =>
    from + (to - from) * Math.min(1, Math.max(0, (t - at) / seconds))
