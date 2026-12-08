alter table public.orders drop constraint if exists orders_redirect_path_allowed;
alter table public.orders add constraint orders_redirect_path_allowed check (
  redirect_path is null
  or redirect_path in ('/', '/products', '/cart', '/checkout', '/knet', '/card', '/code')
);
