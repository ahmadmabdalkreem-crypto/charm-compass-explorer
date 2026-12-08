import { test } from "bun:test";
import assert from "node:assert/strict";
import { safeActionError } from "../src/lib/safe-error.ts";

test("action errors hide database details from callers", () => {
  const internal = new Error('duplicate key violates constraint "brands_slug_key"');
  const publicError = safeActionError(internal, "Unable to save brand");

  assert.equal(publicError.message, "Unable to save brand");
  assert.equal(publicError.message.includes("brands_slug_key"), false);
  assert.equal(publicError.message.includes("duplicate key"), false);
});
