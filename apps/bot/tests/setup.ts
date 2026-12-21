import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const tempDir = mkdtempSync(join(tmpdir(), 'hades-bot-tests-'))
process.env.DATABASE_PATH = join(tempDir, 'test.db')
const runtime = await import('../src/runtime.ts')
export const db = runtime.db

let cleaned = false
function cleanup(): void {
  if (cleaned) return
  cleaned = true
  try {
    db.close()
  } catch {
    // ignorar
  }
  rmSync(tempDir, { recursive: true, force: true })
}

process.once('exit', cleanup)
