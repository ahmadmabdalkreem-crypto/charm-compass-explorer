import { test, expect } from "bun:test";
import { readFileSync } from "node:fs";

// Keep the preview's execution boundary local: no payment input, persistence or RPCs.
test("payment demo cannot accept customer payment data", () => {
  const code = readFileSync(new URL("../src/components/payment/PaymentDemo.tsx", import.meta.url), "utf8");
  expect(code).not.toMatch(/<(?:input|textarea|select|form)\b|contentEditable|on(?:Change|Input|Submit|Paste)\s*=/);
});

test("payment demo and route cannot send or save payment data", () => {
  for (const path of ["../src/components/payment/PaymentDemo.tsx", "../src/routes/card.tsx"]) {
    const code = readFileSync(new URL(path, import.meta.url), "utf8");
    expect(code).not.toMatch(/fetch\s*\(|XMLHttpRequest|sendBeacon|WebSocket|localStorage|sessionStorage|indexedDB|document\.cookie|supabase|useServerFn|\.functions|createOrder|createGuestOrder|<form\b/);
    const imports = [...code.matchAll(/from\s+["']([^"']+)["']/g)].map((match) => match[1]);
    const allowed = ["react", "@tanstack/react-router", "lucide-react", "@/components/payment/PaymentDemo"];
    for (const source of imports) expect(allowed.includes(source) || /^@\/assets\/payment\/[\w.-]+\.asset\.json$/.test(source)).toBe(true);
  }
});
