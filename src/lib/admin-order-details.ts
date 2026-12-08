import { splitOrderNotes } from "./order-payment";

/** Never render internal payment metadata or verification codes as customer notes. */
export function adminOrderDetails(notes?: string | null): { customerNotes: string; last4: string | null } {
  const { last4 } = splitOrderNotes(notes);
  const customerNotes = (notes ?? "").split("\n")
    .filter((line) => !/^\s*\[(?:CARD|KNET|CODE)\]/i.test(line))
    .join("\n").trim();
  return { customerNotes, last4 };
}