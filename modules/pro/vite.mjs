// Build steps this package brings. LodeStar loads it from vite.config.js
// (scripts/vite-plugin-packs.mjs).
import shop from './shop/vite.mjs'

export default ({ root }) => [shop(root)]
