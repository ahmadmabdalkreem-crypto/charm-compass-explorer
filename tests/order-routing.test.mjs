import { test } from "bun:test";
import assert from "node:assert/strict";
import { orderDestinationSchema, hashGuestToken } from "../src/lib/order-routing.ts";

test("admin destinations allow store pages only", () => {
  for (const path of ["/", "/products", "/cart", "/checkout", "/card", "/code"]) assert.equal(orderDestinationSchema.parse(path), path);
  for (const path of ["https://bank.example", "//bank.example", "/admin", "/auth", "/products?redirect=https://example.com"]) assert.equal(orderDestinationSchema.safeParse(path).success, false);
});

test("guest access uses a deterministic hash unique to the capability", async () => {
  assert.equal(await hashGuestToken("abc"), "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  assert.notEqual(await hashGuestToken("abc"), await hashGuestToken("abcd"));
});