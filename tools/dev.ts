import type { Subprocess } from 'bun'
import { fileURLToPath } from 'node:url'

interface Service {
  name: string
  cmd: string[]
  cwd?: string
  env?: Record<string, string>
  /** Si es false, el dev runner sigue aunque el proceso termine. */
  critical: boolean
}

const root = fileURLToPath(new URL('..', import.meta.url))
const isTty = Boolean(process.stdout.isTTY)

const COLORS: Record<string, string> = {
  api: '\x1b[36m',
  bot: '\x1b[32m',
  web: '\x1b[35m',
  dev: '\x1b[33m',
}
const RESET = '\x1b[0m'

function prefix(name: string): string {
  const tag = `[${name}]`
  const color = COLORS[name]
  return isTty && color ? `${color}${tag}${RESET}` : tag
}

function log(name: string, message: string): void {
  process.stdout.write(`${prefix(name)} ${message}\n`)
}

function ownPrefix(name: string): string {
  return `[${name}] `
}

async function pipeLines(
  stream: ReadableStream<Uint8Array>,
  name: string,
): Promise<void> {
  const decoder = new TextDecoder()
  const tag = ownPrefix(name)
  const emit = (raw: string): void => {
    if (!raw) return
    const line = raw.startsWith(tag) ? raw.slice(tag.length) : raw
    process.stdout.write(`${prefix(name)} ${line}\n`)
  }
  let buffer = ''
  for await (const chunk of stream) {
    buffer += decoder.decode(chunk, { stream: true })
    let index = buffer.indexOf('\n')
    while (index >= 0) {
      emit(buffer.slice(0, index).replace(/\r$/, ''))
      buffer = buffer.slice(index + 1)
      index = buffer.indexOf('\n')
    }
  }
  emit(buffer.replace(/\r$/, ''))
}

const port = process.env.PORT ?? '3000'
const hasToken = Boolean(process.env.DISCORD_BOT_TOKEN)

const services: Service[] = [
  {
    name: 'api',
    cmd: ['bun', '--watch', '--no-clear-screen', 'apps/api/src/index.ts'],
    critical: true,
  },
  {
    name: 'web',
    cmd: ['bun', '--cwd', 'apps/web', 'dev'],
    env: { API_TARGET: `http://localhost:${port}` },
    critical: true,
  },
]

if (hasToken) {
  services.push({
    name: 'bot',
    cmd: ['bun', '--watch', '--no-clear-screen', 'apps/bot/src/index.ts'],
    critical: false,
  })
} else {
  log('dev', 'DISCORD_BOT_TOKEN vacío: arranco API y web sin bot.')
}

const children: Subprocess[] = []
let shuttingDown = false

function killTree(child: Subprocess): void {
  if (process.platform === 'win32' && child.pid) {
    Bun.spawnSync(['taskkill', '/PID', String(child.pid), '/T', '/F'], {
      stdout: 'ignore',
      stderr: 'ignore',
    })
    return
  }
  try {
    child.kill()
  } catch {
    // El proceso ya terminó.
  }
}

function shutdown(code = 0): void {
  if (shuttingDown) return
  shuttingDown = true
  for (const child of children) killTree(child)
  setTimeout(() => process.exit(code), 400)
}

process.on('SIGINT', () => shutdown(0))
process.on('SIGTERM', () => shutdown(0))

for (const service of services) {
  const child = Bun.spawn({
    cmd: service.cmd,
    cwd: service.cwd ?? root,
    env: { ...process.env, ...service.env },
    stdin: 'ignore',
    stdout: 'pipe',
    stderr: 'pipe',
  })
  children.push(child)
  void pipeLines(child.stdout, service.name)
  void pipeLines(child.stderr, service.name)

  child.exited.then((code) => {
    if (shuttingDown) return
    if (code === 0) {
      log('dev', `${service.name} terminó.`)
      return
    }
    log('dev', `${service.name} terminó con código ${code}.`)
    if (service.critical) shutdown(code)
  })
}

log(
  'dev',
  `arrancando ${services.map((service) => service.name).join(' + ')} (Ctrl+C para salir)`,
)
