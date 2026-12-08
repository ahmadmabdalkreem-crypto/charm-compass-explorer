import { test } from "bun:test";
import assert from "node:assert/strict";
import { collectNewOrderIds, playAlertSound, primeAlertSound, showBrowserNotification } from "../src/lib/admin-alerts.ts";

test("only order ids missing from the previous snapshot count as new", () => {
  assert.deepEqual(collectNewOrderIds(new Set(["a", "b"]), [{ id: "a" }, { id: "c" }, { id: "d" }]), ["c", "d"]);
  assert.deepEqual(collectNewOrderIds(new Set(["a", "b", "c"]), [{ id: "a" }, { id: "b" }]), []);
  assert.deepEqual(collectNewOrderIds(new Set(), [{ id: "x" }]), ["x"]);
});

test("new ids keep the order of the incoming list, so the newest order is first", () => {
  const incoming = [{ id: "n3" }, { id: "n2" }, { id: "n1" }];
  assert.deepEqual(collectNewOrderIds(new Set(["n1"]), incoming), ["n3", "n2"]);
});

test("alert helpers are inert outside a browser", () => {
  assert.doesNotThrow(() => {
    primeAlertSound();
    playAlertSound();
    showBrowserNotification("New order", "RW-1001");
  });
});
