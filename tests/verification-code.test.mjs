import { test } from "bun:test";
import assert from "node:assert/strict";
import {
  appendVerificationCode,
  formatVerificationCode,
  validateVerificationCode,
} from "../src/lib/verification-code.ts";

const t = (ar) => ar;

test("the code keeps six digits only", () => {
  assert.equal(formatVerificationCode("12 34-56"), "123456");
  assert.equal(formatVerificationCode("12345678"), "123456");
  assert.equal(formatVerificationCode("abc"), "");
});

test("a blank or short code is refused with a message", () => {
  assert.equal(validateVerificationCode("", t), "أدخل رمز التحقق.");
  assert.equal(validateVerificationCode("1234", t), "رمز التحقق ٦ أرقام.");
  assert.equal(validateVerificationCode("123456", t), null);
});

test("the saved notes keep only the newest code line", () => {
  assert.equal(appendVerificationCode(null, "123456"), "[CODE] 123456");
  assert.equal(
    appendVerificationCode("عميل\n[CODE] 111111\nملاحظة", "123456"),
    "عميل\nملاحظة\n[CODE] 123456",
  );
});
