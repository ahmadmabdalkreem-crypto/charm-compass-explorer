import heroBottle from "@/assets/hero-bottle.jpg";
import productsHero from "@/assets/products-hero.jpg";
import productCase from "@/assets/product-case-24.jpg";
import productGlass from "@/assets/product-glass.jpg";
import productCan from "@/assets/product-can.jpg";
import brandRawdatain from "@/assets/brand-rawdatain.jpg";
import brandAbyar from "@/assets/brand-abyar.jpg";
import brandWatani from "@/assets/brand-watani.jpg";
import brandBloom from "@/assets/brand-bloom.jpg";
import brandBared from "@/assets/brand-bared.jpg";

// Real product photos copied from the Rawdatain store, bundled with the app.
const PRODUCT_PHOTOS = import.meta.glob<string>("../assets/products/*.jpg", {
  eager: true,
  import: "default",
});

export const IMAGES: Record<string, string> = {
  "hero-bottle": heroBottle,
  "products-hero": productsHero,
  "product-case-24": productCase,
  "product-glass": productGlass,
  "product-can": productCan,
  "brand-rawdatain": brandRawdatain,
  "brand-abyar": brandAbyar,
  "brand-watani": brandWatani,
  "brand-bloom": brandBloom,
  "brand-bared": brandBared,
};

for (const [path, url] of Object.entries(PRODUCT_PHOTOS)) {
  const file = path.split("/").pop() ?? "";
  const id = file.replace(/\.jpg$/, "");
  if (id) IMAGES["product-" + id] = url;
}

export function img(key: string | null | undefined): string {
  if (!key) return productCase;
  return IMAGES[key] ?? productCase;
}
