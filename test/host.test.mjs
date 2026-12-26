import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { apply } from '../index.js'

function temp(t) {
  const home = mkdtempSync(join(tmpdir(), 'dsh-prompt-'))
  t.after(() => rmSync(home, { recursive: true, force: true }))
  return home
}

function mount(home) {
  let route, section, context, assemble
  const old = process.env.DSH_HOME
  try {
    process.env.DSH_HOME = home
    apply({
      connection: { fetch: { register(value) { route = value } } },
      systemPrompt: { section(value) { section = value }, context(value) { context = value } },
      effect: setup => setup(),
      on(event, fn, options) {
        assert.equal(event, 'system-prompt/assemble')
        assert.equal(options.global, true)
        assemble = fn
      },
    })
  } finally {
    if (old === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = old
  }
  const call = async (body, headers = { 'content-type': 'application/json', 'x-dsh-global-prompt': 'save' }) => {
    const req = new Request('http://local' + route.path, body === undefined ? {} :
      { method: 'POST', headers, body: JSON.stringify(body) })
    const res = await route.fetch(req)
    assert.equal(res.headers.get('cache-control'), 'no-store')
    return { status: res.status, ...await res.json() }
  }
  return { call, section, context, assemble }
}

test('fresh install is empty, literal text survives remount, pause, resume and clear', async t => {
  const home = temp(t)
  const { call, section } = mount(home)
  assert.equal(section.text(), '')
  assert.equal(section.interpolate, false)
  assert.deepEqual(readdirSync(home), [])
  const first = await call()
  const text = '中文 {{not_a_variable}}\n<script>plain text</script> 🐳'
  const saved = await call({ ...first, text })
  assert.equal(saved.status, 200)
  assert.equal(section.text(), text)
  const again = mount(home)
  assert.equal(again.section.text(), text)
  const paused = await again.call({ ...saved, enabled: false })
  assert.equal(again.section.text(), '')
  assert.equal(paused.text, text)
  const active = await again.call({ ...paused, enabled: true })
  assert.equal(again.section.text(), text)
  await again.call({ ...active, text: '' })
  assert.equal(mount(home).section.text(), '')
})

test('stale revisions, malformed data and unmarked writes cannot overwrite a prompt', async t => {
  const { call, section } = mount(temp(t))
  const original = await call()
  const saved = await call({ ...original, text: 'new' })
  assert.equal((await call({ ...original, text: 'stale' })).status, 409)
  assert.equal((await call(saved, {})).status, 400)
  for (const patch of [{ text: 'x'.repeat(65537) }, { text: '\0' }, { enabled: 1 }, { text: {} }]) {
    assert.equal((await call({ ...saved, ...patch })).status, 400)
  }
  assert.equal(section.text(), 'new')
  assert.equal((await call()).revision, saved.revision)
})

test('corrupt settings are left intact and do not block the agent', async t => {
  const home = temp(t)
  mkdirSync(join(home, 'storages'))
  const file = join(home, 'storages', 'dsh-global-prompt.json')
  writeFileSync(file, '{broken')
  const { call, section } = mount(home)
  assert.equal(section.text(), '')
  assert.equal((await call()).code, 'READ')
  assert.equal((await call({ revision: '', enabled: true, text: 'bad' })).code, 'READ')
  assert.equal(readFileSync(file, 'utf8'), '{broken')
})

test('full prompt and regular sessions keep their own refresh state', async t => {
  const { call, section, context, assemble } = mount(temp(t))
  await call({ ...await call(), text: 'shared {{literal}}' })
  const a = { session: {} }, b = { session: {} }
  const run = async (subject, complete) => {
    const value = {
      sections: [{ name: section.name, text: section.text() }, { name: 'persona', complete }],
      contexts: [{ name: context.name, text: context.text(subject) }],
    }
    return (await assemble(value, subject, async () => value)).contexts[0].text
  }
  assert.match(await run(a, true), /shared/)
  assert.equal(await run(b, false), '')
  assert.match(context.text(a), /shared/)
  assert.equal(context.text(b), '')
  await run(a, false)
  assert.equal(context.text(a), '')
})
