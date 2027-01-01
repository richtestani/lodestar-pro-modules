<template>
  <a v-if="shop.store" :href="`${shop.store.cart}?cart=view`" class="shop-cart">
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 3.5h2.8l2.6 11.5h10l2.3-8.2H6.2" /><circle cx="9.2" cy="19" r="1.5" /><circle cx="16.8" cy="19" r="1.5" /></svg>
    <span class="shop-cart-word">Cart</span>
    <span v-if="count" class="shop-cart-count">{{ count }}<span class="shop-cart-sr"> in it</span></span>
  </a>
</template>

<script setup>
// The cart link in the nav bar. Foxy opens its side cart from it, or the
// store's cart page if its script isn't there.
import { useCart } from './useCart.js'

const { shop, count } = useCart()
</script>

<style scoped>
.shop-cart { display: inline-flex; align-items: center; gap: 0.45rem; min-height: 44px; padding: 0 0.5rem; color: var(--mn-bar-text, var(--text)); font-family: var(--font-body); font-size: 0.92rem; font-weight: 600; white-space: nowrap; }
.shop-cart:hover { color: var(--primary); }
.shop-cart svg { width: 1.45rem; height: 1.45rem; fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
.shop-cart-count { min-width: 1.5rem; padding: 0.1rem 0.4rem; border-radius: 99px; background: var(--primary); color: var(--on-primary, #fff); font-size: 0.8rem; line-height: 1.3rem; text-align: center; font-variant-numeric: tabular-nums; }
.shop-cart-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
@media (max-width: 480px) { .shop-cart-word { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); } }
</style>
