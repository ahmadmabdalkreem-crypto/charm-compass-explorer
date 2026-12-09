# Roadmap

- [x] Add non-sensitive customer, address, item and masked-card details to admin orders; safe note filtering tests pass. Live admin view not checked: the editor has no matching store account.

- [x] Fix catalog failures caused by numeric searches and malformed link filters; verify browsing on desktop and phone.

- [x] Merge KNET and card payment into one page at /card.
- [x] Split KNET (`/knet`, 4-digit PIN) and Visa/Mastercard (`/card`, 3-digit CVV) into separate payment pages; `/payment` is now only a chooser. The security code is mandatory in both.
- [x] Make the admin dashboard live: Realtime subscription on `orders` with a `مباشر` / `Live` status badge, batched invalidations, and a one-minute polling fallback (`0004_enable_orders_realtime`).
- [x] Add `/knet` to the admin direction allowlist (`0002_allow_knet_order_direction.sql`); the migration must be applied on Lovable Cloud before admins use the new direction.
- [x] Return the customer to the waiting page automatically after they enter the verification code.
- [x] Verify the admin direction to the code page moves an open waiting page.

- [x] Link uploaded card design as a static no-collection demo at `/card`; verified both previews, local-only simulation with no write requests on desktop/phone, and security tests.
