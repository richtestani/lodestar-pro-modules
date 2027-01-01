// ============================================================
// shop/sign.mjs — Foxy's HMAC signing ("product verification"). Runs in the
// build only: the key never reaches the browser.
//
// Each value is hashed with the product's code and the field's name, and the
// hash goes on the field's name:
//     <input name="price||<hash>" value="28.00">
// A select's choices share one name, so theirs go on the value instead, and a
// field the shopper may change (quantity) is signed as open.
// ============================================================
import crypto from 'node:crypto'

// Foxy hashes the HTML-escaped text, as PHP's htmlspecialchars(…, ENT_COMPAT)
// writes it: & < > and " but not '. Foxy's Node SDK skips this step, so the
// two disagree about a name like "Salt & Pepper"; the PHP helper in Foxy's
// docs is the one that's followed here.
const escape = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

export const hash = (key, code, name, value) => crypto.createHmac('sha256', key).update(escape(`${code}${name}${value}`)).digest('hex')

// What describe() returns, with every field signed
export function sign(d, key) {
  const h = (name, value) => hash(key, d.code, name, value)
  return {
    ...d,
    fixed: d.fixed.map(([n, v]) => [`${n}||${h(n, v)}`, v]),
    choices: d.choices.map((c) => ({ ...c, values: c.values.map((v) => ({ ...v, value: `${v.value}||${h(c.name, v.value)}` })) })),
    quantity: `quantity||${h('quantity', '--OPEN--')}||open`,
  }
}
