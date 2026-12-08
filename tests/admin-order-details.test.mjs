import { test } from "bun:test";
import assert from "node:assert/strict";
import { adminOrderDetails } from "../src/lib/admin-order-details.ts";

test("admin sees customer notes and only the last four payment digits", () => {
  assert.deepEqual(adminOrderDetails("اتصل قبل التوصيل\n[CARD] • **** 1111 • 12/30 • Test Holder"), {
    customerNotes: "اتصل قبل التوصيل", last4: "1111",
  });
});

test("admin customer notes exclude verification codes and all internal payment lines", () => {
  assert.deepEqual(adminOrderDetails("اتصل قبل التوصيل\n [CODE] 246810\n[KNET] • **** 9876 • 12/30 • Test Holder\n[CODE] 123456"), {
    customerNotes: "اتصل قبل التوصيل", last4: "9876",
  });
});

test("cash orders and missing notes do not invent card details", () => {
  assert.deepEqual(adminOrderDetails(null), { customerNotes: "", last4: null });
  assert.deepEqual(adminOrderDetails("عند الباب"), { customerNotes: "عند الباب", last4: null });
});