// 1つの AZ が消えても足りる台数を計算する（実測ではなく計算）

// ピークをさばくのに要る台数
export const requiredTasks = (
  peakPerSecond: number,
  perTaskPerSecond: number,
  targetUsage: number,
): number => Math.ceil(peakPerSecond / (perTaskPerSecond * targetUsage))

// 台数を AZ にできるだけ均等に置き、1番多い AZ が消えても
// required 台が残る、最小の合計台数
export const totalTasks = (required: number, azs: number): number => {
  if (azs < 2) throw new Error('AZ は2つ以上必要')
  return required + Math.ceil(required / (azs - 1))
}

// 均等に置いたときの、AZ ごとの台数（多い順）
export const spread = (total: number, azs: number): number[] =>
  Array.from({ length: azs }, (_, i) =>
    Math.floor(total / azs + (i < total % azs ? 1 : 0)),
  )

// 1番多い AZ が消えた後に残る台数
export const survivors = (total: number, azs: number): number =>
  total - Math.max(...spread(total, azs))
