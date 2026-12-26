// Exercise the shipped prompt service and its projection reducer without a model call.
import { mkdtempSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import * as plugin from '../index.js'

if (!process.env.DSH_TEST_RUNTIME) throw new Error('Set DSH_TEST_RUNTIME to the desktop runtime')
const temp = mkdtempSync(join(tmpdir(), 'dsh-prompt-runtime-'))
process.env.DSH_HOME = temp
process.on('exit', () => rmSync(temp, { recursive: true, force: true }))

const root = join(process.env.DSH_TEST_RUNTIME, 'node_modules', '@deepseek-ai')
const load = name => import(pathToFileURL(join(root, name, 'lib', 'index.js')).href)
const { Context } = await load('cordis')
const { SystemPrompt, renderPrompt, renderContextSnapshot } = await load('dsh-system-prompt')
const ctx = new Context()
let spec, route
const history = new WeakMap()
ctx.provide('sessionProjections', {
  async register(def) {
    spec = def
    return { stateOf: session => history.get(session) ?? def.init() }
  },
})
ctx.provide('connection', {
  fetch: { register(value) { route = value; return () => { route = null } } },
})
const system = ctx.plugin(SystemPrompt, {})
await system
const installed = ctx.plugin(plugin)
await installed
assert(route)
async function save(text, enabled = true) {
  const url = 'http://localhost/api/global-prompt'
  const current = await (await route.fetch(new Request(url))).json()
  const response = await route.fetch(new Request(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-dsh-global-prompt': 'save' },
    body: JSON.stringify({ text, enabled, revision: current.revision }),
  }))
  assert.equal(response.status, 200)
}

const fresh = () => ({ surface: { nodes: [], systemNodes: [] } })
async function step(session) {
  const agent = { session }
  const context = { session, agent, scope: agent }
  const asm = await ctx.systemPrompt.assemble(context)
  const refreshed = ctx.systemPrompt.refreshContext(asm, context)
  const updates = asm.systemUpdates(false)
  for (const { message } of updates) {
    const st = spec.apply(history.get(session) ?? spec.init(), { type: 'system/message', data: { message } })
    history.set(session, st)
    session.surface.nodes.push(message)
  }
  return {
    sys: renderPrompt(asm),
    context: renderContextSnapshot(refreshed),
    updates: updates.flatMap(u => u.message.content.map(c => c.text)).join('\n'),
  }
}

const s = fresh()
const original = await step(s)
const custom = 'first line {{do_not_expand}}\nLine 2'
await save(custom)
const first = await step(s)
assert(first.sys.includes(custom) && first.updates.includes(custom) && !first.context.includes(custom))
assert.equal((await step(s)).updates, '')
assert((await step(fresh())).updates.includes(custom))
await save('v2-new')
const update = await step(s)
assert(update.updates.includes('v2-new') && !update.updates.includes(custom))
await save('v2-new', false)
const off = await step(s)
assert(off.updates.includes('no longer apply') && off.sys === original.sys)
assert.equal((await step(s)).updates, '')
console.log('Regular prompts, resume, deduplication, replacement and pause passed')

const complete = ctx.systemPrompt.section({ name: 'test:complete', text: 'complete persona', order: 0, complete: true })
const suppress = ctx.systemPrompt.suppressRuntimeContext()
await save(custom)
const other = fresh()
const fallback = await step(other)
assert.equal(fallback.sys, 'complete persona')
assert(fallback.context.includes(custom))
await save('other')
assert((await step(other)).context.includes('other'))
await save('', false)
assert.equal((await step(other)).context, '')
suppress()
complete()
await save('last')
const restore = await step(s)
assert(restore.sys.includes('last') && !restore.context)
console.log('Complete persona, refresh and restore passed')
await installed.dispose()
assert.equal(route, null)
assert((await step(s)).updates.includes('no longer apply'))
await system.dispose()
console.log('Disposal passed')
