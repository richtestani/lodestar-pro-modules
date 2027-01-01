// ============================================================
// Shared by the tabs in this folder that set a site up (Podcast, Shop): writing
// several files as one change, and adding to src/config/index.js.
// ============================================================
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { isDeepStrictEqual } from 'node:util'
import { parseAst } from 'vite'

const INDEX = 'src/config/index.js'

export const fail = (status, msg) => Object.assign(new Error(msg), { status })
export const abs = (ctx, f) => path.join(ctx.root, f)
// JSON, with plain keys: how you'd write it by hand
export const source = (v) => JSON.stringify(v, null, 2).replace(/^(\s*)"([a-z_$][\w$]*)":/gim, '$1$2:')

// ---- writing several files, all or none ------------------------

export function transaction(ctx) {
  const before = new Map()
  return {
    write(file, text) {
      const f = abs(ctx, file)
      if (!before.has(file)) before.set(file, fs.existsSync(f) ? fs.readFileSync(f) : null)
      fs.mkdirSync(path.dirname(f), { recursive: true })
      fs.writeFileSync(f, text)
    },
    created(file) { if (!before.has(file)) before.set(file, null) },
    files: () => [...before.keys()],
    rollback() {
      for (const [file, was] of before) {
        if (was === null) fs.rmSync(abs(ctx, file), { force: true })
        else fs.writeFileSync(abs(ctx, file), was)
      }
    },
  }
}

let busy = false
export async function changeFiles(ctx, who, fn) {
  if (busy) throw fail(409, 'Still working on the last one.')
  busy = true
  const tx = transaction(ctx)
  try {
    const out = await fn(tx)
    // Vite would hand out the old config until its file watcher catches up
    for (const f of tx.files()) for (const env of Object.values(ctx.server.environments || {})) env.moduleGraph?.onFileChange(abs(ctx, f).split(path.sep).join('/'))
    ctx.log(`${who}: wrote ${tx.files().join(', ')}`)
    return { ok: true, files: tx.files(), ...out }
  } catch (err) {
    tx.rollback()
    throw err
  } finally { busy = false }
}

// ---- src/config/index.js ---------------------------------------

const exportOf = (ast, name) => ast.body.flatMap((n) => (n.type === 'ExportNamedDeclaration' ? n.declaration?.declarations || [] : [])).find((d) => d.id.name === name)?.init
const keyOf = (p) => p.key?.name ?? p.key?.value

// A name for an import that nothing else in the file uses
function freeName(code, name) {
  while (new RegExp(`\\b${name}\\b`).test(code.replace(/\/\/.*$|\/\*[\s\S]*?\*\//gm, ''))) name += '_'
  return name
}

// Adds ./modules/<key>.js to moduleDefaults and, when asked, ./pages/<page> to
// site.pages, after Home. `readme` is the heading that says how to do it by hand.
export async function registerIn(ctx, tx, { key, page, pageName, readme }) {
  const file = abs(ctx, INDEX)
  const was = fs.readFileSync(file, 'utf8')
  const byHand = (what) => fail(422, `Couldn't add ${what} to ${INDEX}, because that file is set up differently. Add it by hand: see "${readme}" in the lodestar-pro-modules README.`)
  let ast
  try { ast = parseAst(was) } catch (err) { throw fail(422, `${INDEX} has a syntax error: ${err.message}`) }
  const edits = [] // [position, text], put in from the end
  const imports = []

  const defaults = exportOf(ast, 'moduleDefaults')
  if (defaults?.type !== 'ObjectExpression') throw byHand(key)
  const addDefault = !defaults.properties.some((p) => keyOf(p) === key)
  if (addDefault) {
    const name = freeName(was, key)
    imports.push(`import ${name} from './modules/${key}.js'`)
    const entry = name === key ? key : `${key}: ${name}`
    const oneLine = !was.slice(defaults.start, defaults.end).includes('\n') && defaults.properties.length
    edits.push([defaults.start + 1, oneLine ? ` ${entry},` : `\n  ${entry},`])
  }
  if (page) {
    const pages = exportOf(ast, 'site')?.properties?.find((p) => keyOf(p) === 'pages')?.value
    if (pages?.type !== 'ArrayExpression' || !pages.elements.length) throw byHand('the page')
    const name = freeName(was, pageName)
    imports.push(`import { page as ${name} } from './pages/${page}'`)
    edits.push([pages.elements[0].end, `, ${name}`]) // after Home
  }
  if (!edits.length) return
  const lastImport = ast.body.filter((n) => n.type === 'ImportDeclaration').at(-1)
  const at = lastImport ? (was.indexOf('\n', lastImport.end) + 1 || was.length) : 0 // past a comment on the same line
  edits.push([at, `${imports.join('\n')}\n`])
  let code = was
  for (const [pos, text] of edits.sort((a, b) => b[0] - a[0])) code = code.slice(0, pos) + text + code.slice(pos)
  tx.write(INDEX, code)

  // load both versions: nothing else may have changed
  const check = async (text, n) => {
    const copy = path.join(path.dirname(file), `.lodestar-check-${process.pid}-${Date.now()}-${n}.mjs`)
    try {
      fs.writeFileSync(copy, text)
      const m = await import(pathToFileURL(copy).href)
      return JSON.parse(JSON.stringify({ site: m.site, moduleDefaults: m.moduleDefaults }))
    } finally { fs.rmSync(copy, { force: true }) }
  }
  let a, b
  try { [a, b] = [await check(was, 1), await check(code, 2)] } catch (err) { throw fail(500, `Nothing was changed: ${INDEX} wouldn't load afterwards (${err.message}).`) }
  if (addDefault) delete b.moduleDefaults[key]
  if (page) b.site.pages.splice(1, 1)
  if (!isDeepStrictEqual(a, b)) throw fail(500, `Nothing was changed: the edit to ${INDEX} would have altered something else. Add ${key} to moduleDefaults by hand.`)
}
