import { test } from "bun:test";
import assert from "node:assert/strict";
import { productPriceFilsSchema } from "../src/lib/product-validation.ts";

test("product prices must be positive whole fils", () => {
  assert.equal(productPriceFilsSchema.safeParse(0).success, false);
  assert.equal(productPriceFilsSchema.safeParse(-1).success, false);
  assert.equal(productPriceFilsSchema.safeParse(1.5).success, false);
  assert.equal(productPriceFilsSchema.parse(1), 1);
  assert.equal(productPriceFilsSchema.parse(1000), 1000);
});
