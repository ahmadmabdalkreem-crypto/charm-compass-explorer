import { test } from "bun:test";
import assert from "node:assert/strict";
import {
  cardSummaryLine,
  cvvDigitsFor,
  DEFAULT_PAYMENT_BRAND,
  isPaymentBrand,
  last4Of,
  parsePaymentBrandSearch,
  paymentBrandLabel,
  paymentBrands,
  paymentBrandSchema,
} from "../src/lib/payment-brand.ts";
import { adminOrderDetails } from "../src/lib/admin-order-details.ts";

test("the three card methods are offered as one list of choices", () => {
  assert.deepEqual(paymentBrands.map((brand) => brand.id), ["knet", "visa", "mastercard"]);
  assert.equal(paymentBrandLabel("knet", "ar"), "كي نت");
  assert.equal(paymentBrandLabel("mastercard", "en"), "Mastercard");
  assert.equal(DEFAULT_PAYMENT_BRAND, "knet");
});

test("KNET asks for a 4 digit PIN and Visa/Mastercard for a 3 digit code", () => {
  assert.equal(cvvDigitsFor("knet"), 4);
  assert.equal(cvvDigitsFor("visa"), 3);
  assert.equal(cvvDigitsFor("mastercard"), 3);
});

test("only the four last digits and the brand marker are kept in the order notes", () => {
  assert.equal(last4Of("4111 1111 1111 1111"), "1111");
  assert.equal(
    cardSummaryLine("mastercard", { holder: "Test Holder", expiry: "12/30", last4: "1111" }),
    "[CARD] • **** 1111 • 12/30 • Test Holder",
  );
  assert.equal(
    cardSummaryLine("knet", { holder: "عميل تجربة", expiry: "09/28", last4: "9876" }),
    "[KNET] • **** 9876 • 09/28 • عميل تجربة",
  );
});

test("the admin reads the chosen brand back from the notes line and never sees a security code", () => {
  const visa = adminOrderDetails(cardSummaryLine("visa", { holder: "Test Holder", expiry: "12/30", last4: "1111" }));
  assert.equal(visa.brand, "card");
  assert.equal(visa.last4, "1111");
  assert.equal(visa.expiry, "12/30");
  assert.equal(visa.cardholder, "Test Holder");

  const knet = adminOrderDetails(cardSummaryLine("knet", { holder: "عميل تجربة", expiry: "09/28", last4: "9876" }));
  assert.equal(knet.brand, "knet");
  assert.equal(knet.last4, "9876");

  const withCode = adminOrderDetails(
    `${cardSummaryLine("knet", { holder: "عميل تجربة", expiry: "09/28", last4: "9876" })}\n[CODE] 246810`,
  );
  assert.equal(withCode.verificationCode, "246810");
  assert.ok(!withCode.customerNotes.includes("9876"));
});

test("an unknown method in the address bar falls back to the single default choice", () => {
  assert.equal(isPaymentBrand("knet"), true);
  assert.equal(isPaymentBrand("paypal"), false);
  assert.equal(paymentBrandSchema.safeParse("amex").success, false);
  assert.deepEqual(parsePaymentBrandSearch({ method: "mastercard" }), { method: "mastercard" });
  assert.deepEqual(parsePaymentBrandSearch({ method: "amex" }), {});
  assert.deepEqual(parsePaymentBrandSearch({}), {});
});
