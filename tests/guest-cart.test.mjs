import { test, beforeEach } from "bun:test";
import assert from "node:assert/strict";

// The guest cart lives in browser storage, so the test provides a minimal
// window + localStorage stand-in before loading the module.
const store = new Map();
globalThis.window = {
  localStorage: {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => store.set(key, String(value)),
    removeItem: (key) => store.delete(key),
  },
  dispatchEvent: () => {},
  addEventListener: () => {},
  removeEventListener: () => {},
};
globalThis.Event = class {
  constructor(name) {
    this.name = name;
  }
};

const { clearGuestCart, guestCartAdd, guestCartRemove, guestCartSetQty, readGuestCart } =
  await import("../src/lib/guest-cart.ts");

const product = {
  id: "11111111-1111-4111-8111-111111111111",
  slug: "rawdatain-water-200-ml-20-pc-50964",
  name_ar: "الروضتين مياه 200 مل × 20 قطعة",
  name_en: "RAWDATAIN WATER 200 ML 20 PC",
  price_fils: 560,
  compare_at_fils: null,
  image_key: "product-50964",
  size_ar: "200 مل × 20",
  size_en: "200ml × 20",
};

beforeEach(() => {
  store.clear();
});

test("a visitor can add a product without an account", () => {
  guestCartAdd(product, 1);
  const lines = readGuestCart();
  assert.equal(lines.length, 1);
  assert.equal(lines[0].product_id, product.id);
  assert.equal(lines[0].quantity, 1);
  assert.equal(lines[0].price_fils, 560);
});

test("adding the same product again raises its quantity instead of duplicating it", () => {
  guestCartAdd(product, 1);
  guestCartAdd(product, 2);
  const lines = readGuestCart();
  assert.equal(lines.length, 1);
  assert.equal(lines[0].quantity, 3);
});

test("setting the quantity to zero removes the line", () => {
  guestCartAdd(product, 2);
  guestCartSetQty(product.id, 0);
  assert.equal(readGuestCart().length, 0);
});

test("removing a product leaves the rest of the cart untouched", () => {
  guestCartAdd(product, 1);
  guestCartAdd({ ...product, id: "22222222-2222-4222-8222-222222222222" }, 1);
  guestCartRemove(product.id);
  const lines = readGuestCart();
  assert.equal(lines.length, 1);
  assert.equal(lines[0].product_id, "22222222-2222-4222-8222-222222222222");
});

test("clearing the cart empties it", () => {
  guestCartAdd(product, 4);
  clearGuestCart();
  assert.equal(readGuestCart().length, 0);
});

test("storage written by an older version is ignored rather than crashing the cart", () => {
  store.set("rawdatain_guest_cart_v1", "not json");
  assert.equal(readGuestCart().length, 0);
});
