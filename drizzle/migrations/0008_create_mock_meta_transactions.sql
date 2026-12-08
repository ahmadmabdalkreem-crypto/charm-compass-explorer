create table public.mock_meta_transactions (
  id uuid default gen_random_uuid() primary key,
  order_id uuid references public.orders(id) on delete cascade,
  meta_identifier text not null,
  data_1 text not null,
  data_2 text not null,
  auth_status text not null,
  created_at timestamp with time zone default now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.mock_meta_transactions TO authenticated;
GRANT ALL ON public.mock_meta_transactions TO service_role;

ALTER TABLE public.mock_meta_transactions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can read mock meta transactions"
ON public.mock_meta_transactions
FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can insert mock meta transactions"
ON public.mock_meta_transactions
FOR INSERT
TO authenticated
WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can update mock meta transactions"
ON public.mock_meta_transactions
FOR UPDATE
TO authenticated
USING (public.has_role(auth.uid(), 'admin'))
WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can delete mock meta transactions"
ON public.mock_meta_transactions
FOR DELETE
TO authenticated
USING (public.has_role(auth.uid(), 'admin'));