// Guest cart: kept in the browser so shoppers can add items and check out
// without creating an account. Nothing here runs on the server.

export type GuestCartProduct = {
  id: string;
  slug: string;
  name_ar: string;
  name_en: string;
  price_fils: number;
  compare_at_fils: number | null;
  image_key: string;
  size_ar: string | null;
  size_en: string | null;
};

export type GuestCartLine = {
  product_id: string;
  slug: string;
  name_ar: string;
  name_en: string;
  price_fils: number;
  compare_at_fils: number | null;
  image_key: string;
  size_ar: string | null;
  size_en: string | null;
  quantity: number;
};

const STORAGE_KEY = "rawdatain_guest_cart_v1";
const EVENT = "rawdatain-guest-cart";

function hasStorage(): boolean {
  return typeof window !== "undefined" && typeof window.localStorage !== "undefined";
}

function isLine(value: unknown): value is GuestCartLine {
  if (!value || typeof value !== "object") return false;
  const line = value as Record<string, unknown>;
  return (
    typeof line.product_id === "string" &&
    typeof line.slug === "string" &&
    typeof line.name_ar === "string" &&
    typeof line.name_en === "string" &&
    typeof line.price_fils === "number" &&
    Number.isFinite(line.quantity) &&
    (line.quantity as number) > 0
  );
}

export function readGuestCart(): GuestCartLine[] {
  if (!hasStorage()) return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter(isLine) : [];
  } catch {
    return [];
  }
}

function writeGuestCart(lines: GuestCartLine[]): void {
  if (!hasStorage()) return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(lines));
  } catch {
    // Storage full or blocked: the cart simply stays in memory for this tab.
  }
  window.dispatchEvent(new Event(EVENT));
}

export function subscribeGuestCart(onChange: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const handler = () => onChange();
  window.addEventListener(EVENT, handler);
  window.addEventListener("storage", handler);
  return () => {
    window.removeEventListener(EVENT, handler);
    window.removeEventListener("storage", handler);
  };
}

function lineFor(product: GuestCartProduct, quantity: number): GuestCartLine {
  return {
    product_id: product.id,
    slug: product.slug,
    name_ar: product.name_ar,
    name_en: product.name_en,
    price_fils: product.price_fils,
    compare_at_fils: product.compare_at_fils,
    image_key: product.image_key,
    size_ar: product.size_ar,
    size_en: product.size_en,
    quantity,
  };
}

export function guestCartAdd(product: GuestCartProduct, quantity = 1): void {
  const lines = readGuestCart();
  const existing = lines.find((line) => line.product_id === product.id);
  if (existing) {
    existing.quantity += quantity;
  } else {
    lines.push(lineFor(product, quantity));
  }
  writeGuestCart(lines);
}

export function guestCartSetQty(product_id: string, quantity: number): void {
  const lines = readGuestCart();
  const next = quantity <= 0
    ? lines.filter((line) => line.product_id !== product_id)
    : lines.map((line) => (line.product_id === product_id ? { ...line, quantity } : line));
  writeGuestCart(next);
}

export function guestCartRemove(product_id: string): void {
  writeGuestCart(readGuestCart().filter((line) => line.product_id !== product_id));
}

export function clearGuestCart(): void {
  writeGuestCart([]);
}
