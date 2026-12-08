
# Rawdatain water e-commerce clone

Recreate `charm-vault-explorer.lovable.app` — an Arabic-first (RTL) storefront for the Kuwaiti mineral-water brand الروضتين with sister brands Abyar, Watani, Bloom, and Bared. Dark navy premium look, generated bottle photography, real backend for products / cart / wishlist.

## Pages (TanStack routes)

- `/` — Home: hero with bottle photography, coordinates strip, brand grid (5 brands), bestsellers, certifications (NSF / ISO 22000 / PET), delivery banner, footer.
- `/products` — Catalog: hero, brand filter tabs (All / Rawdatain / Abyar / Watani / Bloom / Bared), product grid with discount badges, "add to cart" + quick view.
- `/products/$slug` — Product detail: gallery, price, description, add-to-cart, related.
- `/brands/$brand` — Brand landing (5 pages).
- `/cart` — Cart with quantities, subtotal in KWD, free-delivery threshold (20 KWD).
- `/wishlist` — Saved items.
- `/story` — About / brand story.
- `/auth` — Sign-in / sign-up (email + password) so cart/wishlist persist.

Header: logo, primary nav, search icon, wishlist icon, cart icon with badge, AR/EN toggle. Footer: brand blurb, quick links, contact, certifications.

## Design

- RTL by default (`<html lang="ar" dir="rtl">`); switching to EN flips to LTR.
- Palette: deep navy background (~oklch(0.16 0.05 265)), off-white foreground, subtle gold accent for badges.
- Typography: Arabic — Tajawal or IBM Plex Sans Arabic (headline weight 700); Latin — Inter.
- Generated hero and bottle imagery via imagegen (premium tier for hero, fast for product tiles). Placed in `src/assets/`.

## Data model (Lovable Cloud)

Public read tables (anon SELECT):
- `brands` — id, slug, name_ar, name_en, description_ar, description_en, hero_image, sort_order.
- `products` — id, slug, brand_id fk, name_ar, name_en, description_ar, price_fils (int, KWD*1000), compare_at_fils, image, is_featured, is_bestseller, sort_order.

User-scoped tables (RLS `auth.uid() = user_id`):
- `cart_items` — user_id, product_id, quantity, unique(user_id, product_id).
- `wishlist_items` — user_id, product_id, unique(user_id, product_id).

Seed rows for brands + ~30 products in the same migration as the schema. Grants: SELECT to anon on brands/products; full CRUD to authenticated on their own cart/wishlist; service_role all.

## Server functions

- `listBrands`, `listProducts({ brand?, featured? })`, `getProduct(slug)` — public, server publishable client.
- `getCart`, `addToCart`, `updateCartQty`, `removeFromCart`, `clearCart` — `requireSupabaseAuth`.
- `getWishlist`, `toggleWishlist` — `requireSupabaseAuth`.

Cart/wishlist icons show counts via TanStack Query subscribed to the user's cart/wishlist queries. Unauthenticated add-to-cart triggers a "Sign in to save your cart" inline CTA (never a hard redirect on public routes).

## Head metadata

Unique `head()` per route (title / description / og:title / og:description in Arabic + English mix). Hero image URL wired into og:image on the leaf routes that have a cover (home, product detail, brand). No og:image on `__root`.

## Build order

1. Enable Lovable Cloud.
2. Migration: schema + grants + RLS + brand/product seed data.
3. Generate hero + brand + product imagery, save to `src/assets/`.
4. Root shell: RTL, fonts, dark theme tokens, header + footer.
5. Home route.
6. Products list + brand filter.
7. Product detail + brand landing.
8. Auth route + Supabase browser wiring + `_authenticated` layout kept minimal (we only gate wishlist/cart mutations, not viewing).
9. Cart + wishlist pages with server functions.
10. AR/EN language toggle (i18n via a small context; strings inline per route).
11. Head metadata pass.

## Out of scope

- Payments / checkout (visual only; "Proceed to checkout" is a placeholder toast).
- Real order management, admin panel, inventory.
- Actual delivery integration.
