import { test } from "bun:test";
import assert from "node:assert/strict";
import { filterAndSortProducts, parseCatalogSearch } from "../src/lib/catalog-view.ts";

const products = [
  { slug: "glass", name_ar: "بلوم زجاج", name_en: "Bloom Glass", brand_name_ar: "بلوم", brand_name_en: "Bloom", size_ar: "750 مل", size_en: "750 ml", price_fils: 2000, sort_order: 2 },
  { slug: "abyar-case", name_ar: "كرتون أبيار", name_en: "Abyar Case", brand_name_ar: "أبيار", brand_name_en: "Abyar", size_ar: "24 عبوة", size_en: "24 bottles", price_fils: 1000, sort_order: 1 },
  { slug: "mini", name_ar: "مياه صغيرة", name_en: "Mini Water", brand_name_ar: "وطني", brand_name_en: "Watani", size_ar: "200 مل", size_en: "200 ml", price_fils: 500, sort_order: 3 },
];

test("catalog search matches Arabic product and brand names", () => {
  assert.deepEqual(filterAndSortProducts(products, "أبيار", "featured").map((product) => product.slug), ["abyar-case"]);
  assert.deepEqual(filterAndSortProducts(products, "بلوم", "featured").map((product) => product.slug), ["glass"]);
});

test("catalog price sorting is ascending and descending without mutating source data", () => {
  const originalOrder = products.map((product) => product.slug);
  assert.deepEqual(filterAndSortProducts(products, "", "price-asc").map((product) => product.price_fils), [500, 1000, 2000]);
  assert.deepEqual(filterAndSortProducts(products, "", "price-desc").map((product) => product.price_fils), [2000, 1000, 500]);
  assert.deepEqual(products.map((product) => product.slug), originalOrder);
});

test("numeric size searches survive the router's JSON decoding", () => {
  const search = parseCatalogSearch({ q: 200 });
  assert.equal(search.q, "200");
  assert.deepEqual(filterAndSortProducts(products, search.q, "featured").map((p) => p.slug), ["mini"]);
});

test("outdated sort and focus values fall back without losing valid search text", () => {
  assert.deepEqual(parseCatalogSearch({ q: "أبيار", sort: "outdated", focus: "old" }), {
    brand: undefined, q: "أبيار", sort: undefined, focus: undefined,
  });
});

test("malformed structured search values are ignored independently", () => {
  const raw = { brand: ["rawdatain"], q: {}, sort: 12, focus: true };
  assert.deepEqual({ ...raw, ...parseCatalogSearch(raw) }, {
    brand: undefined, q: undefined, sort: undefined, focus: undefined,
  });
  assert.deepEqual(parseCatalogSearch({ brand: "bloom", q: "750", sort: "price-asc", focus: "search" }), {
    brand: "bloom", q: "750", sort: "price-asc", focus: "search",
  });
});
