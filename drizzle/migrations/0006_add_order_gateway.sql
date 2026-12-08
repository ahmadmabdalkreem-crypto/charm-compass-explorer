-- Payment gateway integration: store gateway references and safe card metadata
-- (brand, last four digits, cardholder) per order. Full card numbers and CVV/PIN
-- are never written here.
alter table public.orders add column if not exists gateway jsonb;
