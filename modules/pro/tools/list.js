// Shared by the toolbox tabs in this folder that add to a list (Podcast,
// Tour dates): building elements, messages, and what comes after "added".
window.ListTool = {
  $: (id) => document.getElementById(id),

  h(tag, props = {}, ...kids) {
    const el = document.createElement(tag)
    for (const [k, v] of Object.entries(props || {})) {
      if (v == null || v === false) continue
      if (k === 'class') el.className = v
      else if (k === 'value') el.value = v
      else if (k.startsWith('on')) el.addEventListener(k.slice(2), v)
      else el.setAttribute(k, v === true ? '' : v)
    }
    for (const kid of kids.flat(9)) if (kid != null && kid !== false) el.append(kid.nodeType ? kid : String(kid))
    return el
  },

  say(el, kind, text) {
    el.className = `msg ${kind}`
    el.textContent = text || ''
    el.hidden = !text
  },

  // the field values of a form, by name
  values: (form) => Object.fromEntries([...new FormData(form)].map(([k, v]) => [k, v])),

  open: (tool) => parent.postMessage({ type: 'lodestar-tools:open', tool }, location.origin),

  // "Not live yet": the two steps between a saved change and the public site
  // (`file` can be a list; `title` replaces "3 shows saved")
  nextSteps(box, { count, noun, file, message, title }) {
    const { h } = this
    box.hidden = !count
    if (!count) return
    const command = `git add ${[file].flat().map((f) => (/[^\w./-]/.test(f) ? `"${f}"` : f)).join(' ')} && git commit -m "${message.replace(/["\\$`!]/g, '')}"`
    const copy = h('button', { class: 'btn', type: 'button', onclick: async () => {
      try { await navigator.clipboard.writeText(command); copy.textContent = 'Copied' } catch { copy.textContent = 'Select and copy it' }
      setTimeout(() => { copy.textContent = 'Copy' }, 1800)
    } }, 'Copy')
    box.replaceChildren(
      h('b', {}, title || `${count} ${noun}${count === 1 ? '' : 's'} saved, not live yet`),
      h('ol', {},
        h('li', {}, 'Commit it. This records the change, and ends Undo.', h('div', { class: 'cmd' }, h('code', {}, command), copy)),
        h('li', {}, 'Publish the site. ', h('button', { class: 'link', type: 'button', onclick: () => this.open('publish') }, 'Open Publish'))))
  },
}
