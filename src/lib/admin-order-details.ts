import { splitOrderNotes } from "./order-payment";

export type AdminOrderDetails = {
  /** What the customer typed in the checkout notes field. */
  customerNotes: string;
  /** Payment brand parsed from the internal notes marker. */
  brand: "card" | "knet" | null;
  /** Cardholder name the customer entered, when a card/KNET order stored one. */
  cardholder: string | null;
  /** Card expiry the customer entered (MM/YY). */
  expiry: string | null;
  last4: string | null;
  /** Latest code the customer typed on the verification page. */
  verificationCode: string | null;
};

const CARD_LINE = /^\s*\[(?:CARD|KNET)\]/i;
const CODE_LINE = /^\s*\[CODE\]\s*(\d+)\s*$/i;

/**
 * Everything the customer entered, for the admin dashboard only: customer notes,
 * masked card details and the verification code. CVV/PIN are never stored, so
 * they cannot appear here.
 */
export function adminOrderDetails(notes?: string | null): AdminOrderDetails {
  const lines = (notes ?? "").split("\n");
  const cardLine = lines.find((line) => CARD_LINE.test(line));
  const { last4 } = splitOrderNotes(notes);

  const parts = cardLine ? cardLine.split("•").map((part) => part.trim()) : [];
  const expiry = parts[2] && /^\d{2}\/\d{2}$/.test(parts[2]) ? parts[2] : null;
  const cardholder = parts.length > 3 ? parts.slice(3).join(" • ").trim() || null : null;

  const codes = lines
    .map((line) => line.match(CODE_LINE))
    .filter((match): match is RegExpMatchArray => Boolean(match));

  const customerNotes = lines
    .filter((line) => !/^\s*\[(?:CARD|KNET|CODE)\]/i.test(line))
    .join("\n")
    .trim();

  return {
    customerNotes,
    brand: cardLine ? (/^\s*\[CARD\]/i.test(cardLine) ? "card" : "knet") : null,
    cardholder,
    expiry,
    last4,
    verificationCode: codes.length ? codes[codes.length - 1][1] : null,
  };
}
