import type { ProductUpdate } from './ui/product-updates'
import entriesJson from './updates.json'

export { ProductUpdatesFeed, useProductUpdatesRead } from './ui/product-updates'
export const productUpdates = entriesJson as ProductUpdate[]
