window.__ModuleLoader__.load({
  id: '@local/dsh-global-prompt',
  factory: require => {
    const { createElement: h, useEffect, useSyncExternalStore } = require('react')
    const path = '/api/global-prompt'
    const max = 65536
    const dict = {
      zh: {
        title: '全局提示词', intro: '为所有会话添加通用指令。保存后，从下一次模型请求开始应用。',
        on: '启用全局提示词', pause: '暂停时保留已保存的内容。', active: '已启用', inactive: '已暂停',
        empty: '尚未设置', editor: '提示词内容', example: '例如：默认使用简体中文。先给结论，再说明关键依据。',
        help: '普通预设追加到系统提示词，使用完整系统提示词的预设通过运行时上下文接收。',
        privacy: '内容会随请求发送给模型，并可能保留在会话历史中。请勿填写密钥或密码。',
        count: '字符', save: '保存', saving: '保存中…', undo: '撤销更改', dirty: '有未保存的更改',
        saved: '已保存', loading: '正在读取…', retry: '重试', reload: '重新载入',
        confirm: '要放弃当前草稿并载入最新保存的内容吗？',
        READ: '无法读取配置。原文件已保留，请检查设置文件后重试。',
        WRITE: '无法写入配置。草稿已保留，请重试。',
        INVALID: '请检查文本长度和无效字符。', NETWORK: '无法连接到 DSH，请稍后重试。',
        CONFLICT: '其他窗口已修改提示词。请先复制想保留的草稿，再重新载入。',
      },
      en: {
        title: 'Global prompt', intro: 'Add shared instructions to all conversations. Saved changes apply on the next model request.',
        on: 'Enable global prompt', pause: 'Pausing keeps your saved text.', active: 'Enabled', inactive: 'Paused',
        empty: 'Not set', editor: 'Instructions', example: 'For example, lead with the conclusion and then explain the key evidence.',
        help: 'Regular presets receive a system section. Full-prompt presets receive these instructions in the runtime context.',
        privacy: 'These instructions go to the model and may remain in session history. Leave out keys and passwords.',
        count: 'characters', save: 'Save', saving: 'Saving…', undo: 'Revert changes', dirty: 'Unsaved changes',
        saved: 'Saved', loading: 'Loading…', retry: 'Retry', reload: 'Reload',
        confirm: 'Discard your draft and load the latest saved instructions?',
        READ: 'Could not read the settings file. Check it and try again.',
        WRITE: 'Could not save. Your draft is still here. Try again.',
        INVALID: 'Check the length and remove invalid characters.', NETWORK: 'Could not reach DSH. Try again.',
        CONFLICT: 'Another window saved changes. Copy any draft you want to keep before reloading.',
      },
    }
    const labels = () => (document.documentElement.lang || 'zh').toLowerCase().startsWith('zh') ? dict.zh : dict.en
    const styles = `
      .dgp{--edge:var(--dsw-alias-border-l1,rgba(128,128,128,.24));--muted:var(--dsw-alias-label-secondary,#858994);--accent:var(--dsw-alias-brand-primary,#285bc9);--on-accent:var(--dsw-alias-bg-layer-1,#fff);display:flex;flex-direction:column;gap:18px;min-width:0;padding:4px 1px 20px;color:var(--dsw-alias-label-primary,inherit);font-size:13px;line-height:1.6}
      .dgp *{box-sizing:border-box}
      .dgp :is(h2,p){margin:0}
      .dgp h2{font-size:19px;letter-spacing:.01em;font-weight:640;line-height:1.5}
      .dgp p,.dgp .sub{color:var(--muted);font-size:12px}
      .dgp header p{margin-top:5px;font-size:13px}
      .dgp .row{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}
      .dgp .switchrow{border:1px solid var(--edge);border-radius:12px;padding:13px 16px;flex-wrap:nowrap;background:var(--dsw-alias-bg-layer-2,transparent)}
      .dgp .switchrow strong,.dgp label{font-weight:550;font-size:14px}
      .dgp button{border:1px solid var(--edge);background:transparent;border-radius:9px;padding:6px 14px;line-height:1.4;font:inherit;color:inherit;cursor:pointer}
      .dgp button:disabled{opacity:.48;cursor:default}
      .dgp button:enabled:hover{background:var(--dsw-alias-bg-layer-1,rgba(130,135,145,.12))}
      .dgp button:is(.primary,[role=switch][aria-checked=true]){background:var(--accent);color:var(--on-accent);border-color:transparent}
      .dgp button.primary:enabled:hover,.dgp [role=switch]:enabled:hover{filter:brightness(1.1)}
      .dgp button[role=switch]{flex:none;width:36px;height:21px;border-radius:12px;padding:2px;border:0;background:#888e98;display:flex;align-items:center}
      .dgp button[role=switch]::after{display:block;content:"";width:17px;height:17px;border-radius:50%;background:var(--on-accent);box-shadow:0 1px 3px #0002}
      .dgp [role=switch][aria-checked=true]::after{margin-left:15px}
      .dgp .inputwrap{display:grid;grid-template-columns:minmax(0,1fr);gap:8px}
      .dgp textarea{display:block;width:100%;min-height:165px;height:clamp(180px,31vh,410px);border:1px solid var(--dsw-alias-border-l2,rgba(128,128,128,.33));border-radius:12px;resize:vertical;padding:13px 15px;background:var(--dsw-alias-bg-layer-2,transparent);font:inherit;font-size:14px;line-height:1.75;color:inherit;caret-color:var(--accent)}
      .dgp textarea::placeholder{color:var(--muted);opacity:.8}
      .dgp textarea:focus{border-color:var(--accent);outline:2px solid color-mix(in srgb,var(--accent) 16%,transparent)}
      .dgp button:focus-visible{outline:2px solid var(--accent);outline-offset:3px}
      .dgp .status{display:inline-flex;gap:6px;align-items:center;font-size:12px;color:var(--muted)}
      .dgp .status:before{content:"";width:7px;height:7px;background:currentColor;border-radius:50%}
      .dgp .active{color:var(--dsw-alias-state-success-primary,#229879)}
      .dgp .error{color:var(--dsw-alias-state-error-primary,#de5151);font-size:13px}
      .dgp .buttons{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-left:auto}
      .dgp footer{padding-top:12px;border-top:1px solid var(--edge);display:grid;gap:4px}
    `

    // Keep unsaved edits in this renderer while navigating between settings pages.
    const listeners = new Set()
    let model = { saved: null, draft: null, busy: '', error: '', notice: '' }
    const subscribe = callback => { listeners.add(callback); return () => listeners.delete(callback) }
    const snapshot = () => model
    const dirty = () => model.draft && (model.draft.enabled !== model.saved.enabled || model.draft.text !== model.saved.text)
    function patch(changes) {
      model = { ...model, ...changes }
      for (const notify of listeners) notify()
    }
    async function request(save = false) {
      if (model.busy || (save && !dirty())) return
      patch({ busy: save ? 'saving' : 'loading', error: '', notice: '' })
      try {
        const options = save ? {
          method: 'POST', headers: { 'content-type': 'application/json', 'x-dsh-global-prompt': 'save' },
          body: JSON.stringify(model.draft),
        } : {}
        const response = await fetch(path, { ...options, cache: 'no-store', credentials: 'include', signal: AbortSignal.timeout(12000) })
        const data = await response.json()
        if (!response.ok || data.ok !== true || typeof data.text !== 'string' || typeof data.enabled !== 'boolean' || typeof data.revision !== 'string') {
          patch({ busy: '', error: ['READ', 'WRITE', 'INVALID', 'CONFLICT'].includes(data.code) ? data.code : 'NETWORK' })
          return
        }
        const saved = { text: data.text, enabled: data.enabled, revision: data.revision }
        patch({ saved, draft: saved, busy: '', notice: save ? 'saved' : '' })
      } catch {
        patch({ busy: '', error: 'NETWORK' })
      }
    }
    function Panel() {
      const ui = labels()
      const { draft, saved, busy, error, notice } = useSyncExternalStore(subscribe, snapshot)
      useEffect(() => { if (!dirty()) void request() }, [])
      const changed = dirty()
      const needsReload = error === 'CONFLICT' || error === 'READ'
      function change(value) {
        if (!busy) patch({ draft: { ...model.draft, ...value }, notice: '' })
      }
      const reload = () => { if (!changed || window.confirm(ui.confirm)) void request() }
      const active = saved?.enabled && !!saved.text.trim()
      const status = !saved?.enabled ? ui.inactive : active ? ui.active : ui.empty
      const btn = (text, onClick, props) => h('button', { type: 'button', onClick, ...props }, text)
      return h('section', { className: 'dgp', 'aria-busy': !!busy,
        onKeyDown: event => {
          if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's' && !event.nativeEvent.isComposing) {
            event.preventDefault()
            if (changed && !busy && !needsReload) void request(true)
          }
        } },
        h('header', null, h('div', { className: 'row' }, h('h2', null, ui.title),
          saved && h('span', { className: active ? 'status active' : 'status' }, status)),
          h('p', null, ui.intro)),
        !draft && busy && h('p', { role: 'status' }, ui.loading),
        error && h('div', { className: 'row error', role: 'alert' }, ui[error],
          btn(needsReload && changed ? ui.reload : ui.retry, changed && !needsReload ? () => request(true) : reload, { disabled: !!busy })),
        draft && h('div', { className: 'row switchrow' },
          h('div', null, h('strong', null, ui.on), h('p', null, ui.pause)),
          btn('', () => change({ enabled: !draft.enabled }), { role: 'switch', 'aria-label': ui.on, 'aria-checked': draft.enabled, disabled: !!busy })),
        draft && h('div', { className: 'inputwrap' },
          h('div', { className: 'row' }, h('label', { htmlFor: 'dgp-text' }, ui.editor),
            h('span', { className: 'sub' }, draft.text.length.toLocaleString() + ' / 65,536 ' + ui.count)),
          h('textarea', { id: 'dgp-text', value: draft.text, placeholder: ui.example, spellCheck: false,
            readOnly: !!busy, maxLength: max, onChange: event => change({ text: event.target.value }) })),
        draft && h('div', { className: 'row' },
          h('span', { className: 'sub', role: 'status' }, busy ? ui[busy] : changed ? ui.dirty : ui[notice] || ''),
          h('div', { className: 'buttons' },
            btn(ui.undo, () => patch({ draft: saved, notice: '' }), { disabled: !changed || !!busy }),
            btn(busy === 'saving' ? ui.saving : ui.save, () => request(true),
              { className: 'primary', title: ui.save + ' (Ctrl+S)', disabled: !changed || !!busy || needsReload }))),
        h('footer', null, h('p', null, ui.help), h('p', null, ui.privacy)))
    }

    function PromptIcon({ size = 18 }) {
      return h('svg', {
        width: size, height: size, viewBox: '0 0 24 24', fill: 'none',
        stroke: 'currentColor', strokeWidth: 1.85, strokeLinecap: 'round', strokeLinejoin: 'round',
        'aria-hidden': true, focusable: false,
      },
        h('path', { d: 'M6 3.5h12a3 3 0 0 1 3 3V15a3 3 0 0 1-3 3h-7l-5.5 3v-3.1A3 3 0 0 1 3 15V6.5a3 3 0 0 1 3-3Z' }),
        h('path', { d: 'm7.5 8 3 2.75-3 2.75M13 13.5h3.5' }),
      )
    }

    function label() { return labels().title }
    function apply(ctx) {
      ctx.effect(() => {
        const tag = document.createElement('style')
        tag.dataset.pluginCss = 'dsh-global-prompt'
        tag.textContent = styles
        document.head.appendChild(tag)
        return () => tag.remove()
      }, 'global-prompt: styles')
      ctx.slots.inject('settings.section', () =>
        ctx.slots.register({ name: 'settings.section', id: 'global-prompt', order: 24, label }, Panel))
      ctx.slots.inject('settings.section.icon', () =>
        ctx.slots.register({ name: 'settings.section.icon', id: 'global-prompt' }, PromptIcon))
    }

    return { apply, inject: ['slots'] }
  },
})
