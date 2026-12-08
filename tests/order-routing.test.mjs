import { test } from "bun:test";
import assert from "node:assert/strict";
import { orderDestinationSchema, orderDestinations, hashGuestToken } from "../src/lib/order-routing.ts";

test("admin destinations allow store pages only", () => {
  for (const path of ["/", "/products", "/cart", "/checkout", "/knet", "/card", "/code"]) assert.equal(orderDestinationSchema.parse(path), path);
  for (const path of ["https://bank.example", "//bank.example", "/admin", "/auth", "/products?redirect=https://example.com", "/knet/.."]) assert.equal(orderDestinationSchema.safeParse(path).success, false);
});

test("every destination offered to admins is accepted by the schema", () => {
  for (const destination of orderDestinations) {
    assert.equal(orderDestinationSchema.parse(destination.path), destination.path, destination.path);
    assert.ok(destination.ar.length > 0 && destination.en.length > 0, destination.path);
  }
});

test("KNET has its own direction next to card payment", () => {
  const paths = orderDestinations.map((destination) => destination.path);
  assert.ok(paths.includes("/knet"));
  assert.ok(paths.includes("/card"));
});

test("guest access uses a deterministic hash unique to the capability", async () => {
  assert.equal(await hashGuestToken("abc"), "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  assert.notEqual(await hashGuestToken("abc"), await hashGuestToken("abcd"));
});
