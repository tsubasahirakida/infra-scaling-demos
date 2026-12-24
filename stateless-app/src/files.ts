import { randomUUID } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/

export type FileStore = {
  save(content: string): Promise<string>
  read(id: string): Promise<string | null>
}

// その台のディスクに置く。ほかの台のディスクは読めない
export function localFiles(dir: string): FileStore {
  return {
    async save(content) {
      const id = randomUUID()
      await mkdir(dir, { recursive: true })
      await writeFile(join(dir, id), content)
      return id
    },
    async read(id) {
      // id をそのままパスにしない。決まった形だけを受け付ける
      if (!UUID.test(id)) return null
      return readFile(join(dir, id), 'utf8').catch(() => null)
    },
  }
}
