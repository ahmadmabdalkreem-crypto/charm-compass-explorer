import { test, expect } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { PaymentDemo } from "../src/components/PaymentDemo";

test("payment demo offers only fixed masked data and no payment data collection", () => {
  const html = renderToStaticMarkup(<PaymentDemo brandLabel="كي نت" logoUrl="https://example.com/logo.png" />);
  expect(html).toContain("•••• •••• •••• 0000");
  expect(html).toContain("عميل تجريبي");
  expect(html).toContain("8.000 د.ك");
  expect(html).not.toMatch(/<(input|textarea|form)\b|contenteditable|type="submit"/i);
});
