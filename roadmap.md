# Roadmap

- [x] Name the waiting page «WAITING» at `/waiting`, opened straight after payment, and verify it on phone.


- [x] Add a dedicated «بانتظار التحقق» page opened straight after payment, with live status and admin directions, verified on phone and desktop.

- [x] Add a standalone card payment page (`/card`) reachable from the payment page, with required card fields and the same awaiting-verification submit, verified on phone and desktop.

- [x] Add the exact payment logo images from the supplied reference and verify their display.

- [x] Match the supplied payment screenshot’s layout, colors, delivery card, payment panel and actions; verify on phone and desktop.

- [x] Make every checkout and payment field mandatory, with inline errors that block navigation and submission.
- [x] Rebuild the payment page in the original store's order — points, delivery method, then payment — and verify it on phone and desktop.

- [x] Move payment selection to a separate store page, preserve checkout details during navigation, and verify guest submission.

- [x] Verify guest and account orders appear in admin, with refresh and clear loading errors.
- [x] Let admins direct waiting customers to an allowed store page, secured for guests and verified end to end.

- [x] Open a store-branded payment window when selecting KNET or bank card and verify it on phone and desktop.
- [x] After confirming required details, show awaiting verification without marking the payment as paid.

- [x] Improve brand browsing, product clarity, cart summaries, and checkout orientation without changing payment rules.
- [x] Verify the complete browsing-to-checkout experience on phone and desktop.

- [x] Inspect uploaded archive and preserve existing accounts, catalog, and admin authorization.
- [x] Add Cloud-backed orders, order items, checkout, and order confirmation.
- [x] Merge order statistics, order status management, and customer reporting into `/admin`.
- [x] Verify customer checkout and admin management end to end, including authorization and build health.
- [x] Confirm no real record export exists in the archive; retain all current Cloud records and do not import demo fixtures.
- [x] Enable KNET checkout as a pending-payment order while preserving cash on delivery.
- [x] Add admin payment confirmation and verify KNET and cash orders end to end.
- [x] Add fast catalog search, sorting, and clearer empty states.
- [x] Add a customer order-history page with live order and payment status.
- [x] Add admin order search and payment filters while preserving manual KNET confirmation.
- [x] Improve mobile navigation, language switching, and account access.
- [x] Verify the enhanced storefront and admin flows end to end.
- [x] Copy the real product catalog (names, sizes, prices, images) from store.alrawdatain.com and replace the placeholder prices.
- [x] Keep browsing, cart, and checkout available without signing in; sign-in must stay optional.
- [x] Show saved wishlist state on product cards and product details with clear toggle feedback.
- [x] Improve the wishlist page with saved-product counts, cart actions, and reliable removal.
- [x] Verify wishlist persistence, cart addition, and removal with a signed-in shopper.
- [x] Improve phone touch targets, bottom navigation, and sticky product/cart/checkout actions.
- [x] Make product detail pages open from the catalog and verify the phone checkout flow end to end.
- [x] Return shoppers to the page they came from after sign-in instead of dropping them on the home page.
- [x] Keep catalog search and sort state in the URL, focus search from the header, and make “show all products” clear the brand filter.
- [x] Replace raw database errors with friendly bilingual messages across cart, checkout, wishlist, and admin actions.
- [x] Rework product cards into valid, keyboard-friendly cards with inline add-to-cart and wishlist feedback.
- [x] Improve checkout form accessibility: linked labels, textarea notes, mobile autofill, and prefilled contact details.
- [x] Refresh storefront caches after admin catalog edits so product and brand changes appear immediately.
- [x] Let shoppers browse, add to cart, and check out without creating an account (silent anonymous session, with sign-in as fallback).
- [x] Show cash on delivery as currently unavailable and add KNET and bank-card steps that move the order to “under review” without storing full card numbers.
- [x] Bundle brand, logo, and hero images with the app so local previews match production.
