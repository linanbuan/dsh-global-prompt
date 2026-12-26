import { randomUUID } from 'node:crypto'
import { mkdirSync, readFileSync, renameSync, unlinkSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

export const name = 'dsh-global-prompt'
export const inject = ['systemPrompt', 'connection']

const SECTION = 'local:global-prompt'
const FALLBACK = 'local:global-prompt:context'
const MAX = 65536

function valid(data) {
  return data && typeof data.enabled === 'boolean' &&
    typeof data.text === 'string' && data.text.length <= MAX && !data.text.includes('\0') &&
    typeof data.revision === 'string'
}

function respond(payload, status = 200) {
  return Response.json(payload, { status, headers: { 'cache-control': 'no-store' } })
}

// A missing file is the fresh install state. Never overwrite an unreadable file.
function readState(file) {
  try {
    const data = JSON.parse(readFileSync(file, 'utf8'))
    if (valid(data) && data.version === 1) {
      return { enabled: data.enabled, text: data.text, revision: data.revision }
    }
  } catch (e) {
    if (e.code === 'ENOENT') return { enabled: true, text: '', revision: '' }
  }
  return null
}

function persist(dir, file, state) {
  mkdirSync(dir, { recursive: true })
  const temp = file + '.' + randomUUID() + '.tmp'
  try {
    writeFileSync(temp, JSON.stringify({ version: 1, ...state }) + '\n', { mode: 0o600, flag: 'wx' })
    renameSync(temp, file)
  } catch (error) {
    try { unlinkSync(temp) } catch { /* No temporary file was created. */ }
    throw error
  }
}

export function apply(ctx) {
  const dir = join(process.env.DSH_HOME || join(homedir(), '.dsh'), 'storages')
  const file = join(dir, 'dsh-global-prompt.json')
  let state = readState(file)
  if (!state) ctx.logger?.warn?.('全局提示词读取失败，已暂停注入，请检查设置文件。')

  // DSH owns ordering, history, replacements, compaction and retirement.
  // With interpolation disabled even an unknown {{variable}} is plain text.
  ctx.systemPrompt.section({
    name: SECTION,
    order: 10300,
    interpolate: false,
    text: () => state?.enabled ? state.text.trim() : '',
  })

  // DSH keeps only the persona for a complete preset. Pass the same captured
  // instruction as a runtime context there, leaving its system text untouched.
  // refreshContext() re-resolves the provider before each attempt.
  const captured = new WeakMap()
  const subject = ({ session, agent }) => session ?? agent?.session ?? agent
  ctx.systemPrompt.context({
    name: FALLBACK,
    order: 10300,
    required: true,
    interpolate: false,
    text: context => captured.get(subject(context)) ?? '',
  })
  ctx.on('system-prompt/assemble', async (_initial, context, next) => {
    const assembly = await next()
    const entry = assembly.contexts.find(item => item.name === FALLBACK)
    if (!entry) return assembly
    const text = assembly.sections.find(item => item.name === SECTION && !item.retire)?.text ?? ''
    const useContext = text && assembly.sections.some(item => item.complete)
    entry.text = useContext ? 'User global instructions:\n' + text : ''
    const key = subject(context)
    if (key && typeof key === 'object') {
      if (useContext) captured.set(key, entry.text)
      else captured.delete(key)
    }
    return assembly
  }, { global: true })

  async function fetch(request) {
    if (request.method === 'GET') {
      state = readState(file)
      return state ? respond({ ok: true, ...state }) : respond({ ok: false, code: 'READ' }, 500)
    }
    if (request.method !== 'POST' || request.headers.get('x-dsh-global-prompt') !== 'save' ||
        !/^application\/json(?:;|$)/i.test(request.headers.get('content-type') ?? '')) {
      return respond({ ok: false, code: 'INVALID' }, 400)
    }
    let input
    try { input = await request.json() } catch { /* validate below */ }
    if (!valid(input)) return respond({ ok: false, code: 'INVALID' }, 400)

    // No await between revision check, atomic rename and switching the reader.
    const current = readState(file)
    if (!current) return respond({ ok: false, code: 'READ' }, 500)
    if (input.revision !== current.revision) return respond({ ok: false, code: 'CONFLICT' }, 409)
    const saved = { enabled: input.enabled, text: input.text, revision: randomUUID() }
    try { persist(dir, file, saved) }
    catch { return respond({ ok: false, code: 'WRITE' }, 500) }
    state = saved
    return respond({ ok: true, ...state })
  }

  ctx.effect(() => ctx.connection.fetch.register({
    path: '/api/global-prompt',
    methods: ['GET', 'POST'],
    requestBody: 'buffered',
    fetch,
  }), 'global-prompt: settings')
}
