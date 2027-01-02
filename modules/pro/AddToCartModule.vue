<template>
  <section v-if="notice || item?.soldOut || product" class="section atc">
    <div class="container atc-wrap">
      <p v-if="notice" class="atc-notice">{{ notice }}</p>
      <p v-if="item?.soldOut" class="atc-out">{{ soldOutLabel }}</p>
      <form v-else-if="product" :key="product.code" :action="shop.store.cart" method="post" class="atc-form">
        <input v-for="[name, value] in product.fixed" :key="name" type="hidden" :name="name" :value="value" />
        <fieldset v-for="c in choices === 'buttons' ? product.choices : []" :key="c.name" class="atc-picks">
          <legend>{{ c.label }}</legend>
          <label v-for="v in c.values" :key="v.label" class="atc-pick" :class="{ 'is-out': v.out }">
            <input type="radio" :name="c.name" :value="v.value" :disabled="v.out" :checked="c.values.length === 1" required />
            <span>{{ v.label }}{{ extra(v.add) }}<span v-if="v.out" class="atc-sr">, sold out</span></span>
          </label>
        </fieldset>
        <label v-for="c in choices === 'buttons' ? [] : product.choices" :key="c.name" class="atc-field">
          <span>{{ c.label }}</span>
          <select :name="c.name" required>
            <option v-if="c.values.length > 1" value="" disabled selected>Choose</option>
            <option v-for="v in c.values" :key="v.label" :value="v.value" :disabled="v.out">{{ v.label }}{{ extra(v.add) }}{{ v.out ? ', sold out' : '' }}</option>
          </select>
        </label>
        <label v-if="quantity" class="atc-field atc-qty">
          <span>Quantity</span>
          <input type="number" :name="product.quantity" value="1" min="1" :max="product.maxQuantity || undefined" step="1" required inputmode="numeric" />
        </label>
        <button class="btn atc-btn">{{ label }}</button>
      </form>
    </div>
  </section>
</template>

<script setup>
// A product's cart button, for a collection's item page. It's an ordinary form
// that posts to the store, so it works before Foxy's script has loaded and
// without it; with it, the side cart opens instead.
//
// The fields come ready from the build, signed: see shop/vite.mjs. Each item
// can carry options, code, weight, maxQuantity, cartCategory and soldOut.
import { computed } from 'vue'
import { useCart } from './shop/useCart.js'

const props = defineProps({
  item: { type: Object, default: null },         // from context; only an item page has one
  collectionSlug: { type: String, default: '' }, // from context
  label: { type: String, default: 'Add to cart' },
  soldOutLabel: { type: String, default: 'Sold out' },
  quantity: { type: Boolean, default: true },    // show the quantity box
  choices: { type: String, default: 'list' },    // 'list' | 'buttons': how options are picked
})

const { shop, productFor, refused } = useCart()
const product = computed(() => (shop.store && props.item ? productFor(props.collectionSlug, props.item.slug) : null))

const notice = computed(() => {
  if (!import.meta.env.DEV) return ''
  if (!props.item) return "[shop] addToCart only works on a product's page. Take it out of this page and put it in a collection's itemSections: see the lodestar-pro-modules README → Shop."
  if (shop.problem) return `[shop] ${shop.problem}`
  if (refused.value) return `[shop] ${refused.value}`
  if (!shop.store) return '[shop] No shop settings yet. Add src/config/modules/shop.js: see the lodestar-pro-modules README.'
  return product.value || props.item.soldOut ? '' : `[shop] This item has no cart button: its price (${JSON.stringify(props.item.price ?? '')}) isn't an amount.`
})

// ' (+$3)', with whatever currency sign the item's own price uses
const sign = computed(() => /^\s*([$£€])/.exec(String(props.item?.price ?? ''))?.[1] || '')
const extra = (n) => (n ? ` (${n < 0 ? '−' : '+'}${sign.value}${Number.isInteger(n) ? Math.abs(n) : Math.abs(n).toFixed(2)})` : '')
</script>

<style scoped>
.atc { padding-block: 1.5rem; }
.atc-wrap { max-width: 720px; }
.atc-form { display: flex; flex-wrap: wrap; align-items: flex-end; gap: 1rem; }
.atc-field { display: grid; gap: 0.35rem; flex: 1 1 150px; font-family: var(--font-body); font-size: 0.9rem; font-weight: 600; color: var(--text); }
.atc-qty { flex: 0 0 6.5rem; }
.atc-field select, .atc-field input { width: 100%; min-height: 48px; padding: 0 0.8rem; border: 1px solid var(--border); border-radius: min(var(--radius), 8px); background: var(--surface); color: var(--text); font: 400 1rem var(--font-body); }
.atc-field select:focus-visible, .atc-field input:focus-visible { outline: 2px solid var(--primary); outline-offset: 2px; }
.atc-picks { flex: 1 0 100%; display: flex; flex-wrap: wrap; gap: 0.5rem; min-width: 0; margin: 0; border: 0; padding: 0; }
.atc-picks legend { padding: 0; margin-bottom: 0.45rem; font-family: var(--font-body); font-size: 0.9rem; font-weight: 600; color: var(--text); }
.atc-pick { position: relative; cursor: pointer; }
.atc-pick input { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; opacity: 0; cursor: inherit; }
.atc-pick > span { display: flex; align-items: center; justify-content: center; min-width: 3.4rem; min-height: 48px; padding: 0 0.9rem; border: 1.5px solid var(--border); border-radius: min(var(--radius), 8px); background: var(--surface); color: var(--text); font: 600 1rem var(--font-body); }
.atc-pick input:checked + span { background: var(--text); border-color: var(--text); color: var(--bg); }
.atc-pick input:focus-visible + span { outline: 2px solid var(--primary); outline-offset: 2px; }
.atc-pick.is-out { cursor: default; }
.atc-pick.is-out > span { text-decoration: line-through; opacity: 0.5; }
.atc-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
.atc-btn { flex: 1 0 180px; min-height: 48px; border: 0; cursor: pointer; }
.atc-out { margin: 0; font-family: var(--font-body); font-size: 1.05rem; font-weight: 600; color: var(--text-muted); }
.atc-notice { margin: 0 0 1rem; padding: 0.75rem 1rem; border-radius: 6px; background: #b91c1c; color: #fff; font: 600 0.85rem/1.5 system-ui, sans-serif; }
</style>
