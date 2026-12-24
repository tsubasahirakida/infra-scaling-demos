// ブラウザから S3 へ直接送るための URL を作る例。
// S3 には接続して試していない（型の確認だけ）
import { randomUUID } from 'node:crypto'
import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'

const s3 = new S3Client({ region: 'ap-northeast-1' })

export async function createUploadUrl(bucket: string) {
  // 保存する名前はサーバーで決める。利用者の付けた名前を使わない
  const key = `uploads/${randomUUID()}`
  const url = await getSignedUrl(
    s3,
    new PutObjectCommand({ Bucket: bucket, Key: key }),
    { expiresIn: 300 }, // 5分で使えなくなる
  )
  return { key, url }
}
