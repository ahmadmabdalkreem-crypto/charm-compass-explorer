import { test } from "bun:test";
import assert from "node:assert/strict";
import { hasDeliveryDetails } from "../src/lib/checkout-validation.ts";

test("payment submission needs complete delivery details", () => {
  const draft = { customer_name: "عميل", phone: "50000000", area: "السالمية", block: "1", street: "شارع", house: "2" };
  assert.equal(hasDeliveryDetails(draft), true);
  for (const field of Object.keys(draft)) assert.equal(hasDeliveryDetails({ ...draft, [field]: " " }), false);
});