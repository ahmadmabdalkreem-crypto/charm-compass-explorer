import { test } from "bun:test";
import assert from "node:assert/strict";
import { adminOrderDetails } from "../src/lib/admin-order-details.ts";

test("admin sees customer notes and the masked card details the customer entered", () => {
  assert.deepEqual(adminOrderDetails("اتصل قبل التوصيل\n[CARD] • **** 1111 • 12/30 • Test Holder"), {
    customerNotes: "اتصل قبل التوصيل",
    brand: "card",
    cardholder: "Test Holder",
    expiry: "12/30",
    last4: "1111",
    verificationCode: null,
  });
});

test("KNET orders are labelled and keep their own masked details", () => {
  assert.deepEqual(adminOrderDetails("[KNET] • **** 9876 • 09/28 • عميل تجربة"), {
    customerNotes: "",
    brand: "knet",
    cardholder: "عميل تجربة",
    expiry: "09/28",
    last4: "9876",
    verificationCode: null,
  });
});

test("customer notes exclude internal payment lines and keep only the latest verification code", () => {
  assert.deepEqual(adminOrderDetails("اتصل قبل التوصيل\n [CODE] 246810\n[KNET] • **** 9876 • 12/30 • Test Holder\n[CODE] 123456"), {
    customerNotes: "اتصل قبل التوصيل",
    brand: "knet",
    cardholder: "Test Holder",
    expiry: "12/30",
    last4: "9876",
    verificationCode: "123456",
  });
});

test("a normal customer note is kept while the code line is separated", () => {
  const details = adminOrderDetails("اتركه عند الباب\n[CODE] 654321");
  assert.equal(details.customerNotes, "اتركه عند الباب");
  assert.equal(details.verificationCode, "654321");
});

test("cash orders and missing notes do not invent card details", () => {
  const empty = { customerNotes: "", brand: null, cardholder: null, expiry: null, last4: null, verificationCode: null };
  assert.deepEqual(adminOrderDetails(null), empty);
  assert.deepEqual(adminOrderDetails("عند الباب"), { ...empty, customerNotes: "عند الباب" });
});
