<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

## Routing

Normalize catalog URL values with `parseCatalogSearch` in `catalog-view.ts`; router JSON decoding turns numeric size queries into numbers, so strict string validation breaks search links.

A route file whose name nests under another path segment (for example `products.$slug.tsx` under `products.tsx`) only renders when its parent route renders an outlet, so keep such parents as thin layout routes and put the page content in the matching index route (`products.index.tsx`).


## Guest shopping

Shoppers must be able to buy without an account, so the cart lives in browser storage for
visitors and guest orders go through a public server function that re-reads prices from the
database — anonymous sign-ins are not available on Lovable Cloud, so a session cannot be
minted for a visitor.

## Shopping orientation

Use the shared ShoppingSteps component on cart and checkout pages to keep navigation consistent without introducing sign-in or checkout gates.

## Payment selection presentation

Payment method selection happens on the store's own payment page (/card), never in a dialog. Keep delivery draft in a root-mounted React context across navigation, never persist full card details, and submit from the payment page without changing server-side pricing or verification rules.

## Customer direction

Admin customer directions use a shared allowlist of public store pages and server-side admin authorization; never accept external URLs. The destination list lives in two places — the app's allowlist and a database check constraint on the order — so a new destination needs both, or the direction is rejected. Guest status reads require the random checkout capability matched by its SHA-256 hash and return only status and destination, preventing order-ID-only access. Poll only while the confirmation/admin pages are mounted so open customers can receive directions without a sign-in gate.

## Payment visual scope

Scope screenshot-matched payment styling under `.payment-reference` so the rest of the storefront retains its shared theme.

## Payment pages

`/card` is the payment page: it offers KNET, Visa and Mastercard as ONE choice — a single list, never two separate options or tiles — and reuses the shared card validation and the same submit path. `/knet` stays a standalone unavailable notice, and `/payment` is a chooser that passes the chosen method to `/card` through the `method` query. Keep the method's security code mandatory and never persist it — the notes summary carries only the method marker, last four digits, expiry and holder. Both `/knet` and `/card` are admin direction destinations, so the app allowlist and the database check constraint (migration `0002_allow_knet_order_direction`) list the same paths.

## Verification waiting page

Straight after payment the customer lands on the dedicated waiting page (`/waiting`), named «WAITING» with the Arabic «بانتظار التحقق» line beneath it, which shows the awaiting-verification state and follows admin directions; the order confirmation page keeps the full order details. Both pages share one order watcher so polling and guest access stay identical.

## Admin order presentation

Use `adminOrderDetails` for admin notes and card summaries; it returns everything the customer entered — notes, card brand, cardholder name, expiry, last four digits and the latest verification code — while never rendering the CVV/PIN, because that code is not stored anywhere. Customer-facing pages must keep showing only the customer's own notes.

## Live admin dashboard

The dashboard subscribes to `public.orders` through Supabase Realtime and invalidates the `admin-orders` query whenever a row changes; the 60-second poll is only a fallback for a dropped socket. Keep the `orders` table in the `supabase_realtime` publication (migration `0004_enable_orders_realtime`) and keep the admin read policy in place, because Realtime delivers only rows the signed-in admin may select.

## Route build compatibility

Keep route modules on TanStack Start with a `createFileRoute` export; Remix loaders and actions are incompatible with the build. The KNET route stays an unavailable notice until an approved provider is connected; never reinstate raw payment-data collection to fix a build.
