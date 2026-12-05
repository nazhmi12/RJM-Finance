-- Production hardening & invoices table migration for RJM Finance

-- 1) Ensure helper & trigger functions have locked search_path and least-privilege grants
alter function public.handle_new_user() security definer set search_path = public;
revoke all on function public.handle_new_user() from public, anon, authenticated;

alter function public.current_company_id() security definer set search_path = public;
revoke all on function public.current_company_id() from public, anon;
grant execute on function public.current_company_id() to authenticated;

alter function public.current_user_role() security definer set search_path = public;
revoke all on function public.current_user_role() from public, anon;
grant execute on function public.current_user_role() to authenticated;

alter function public.record_receivable_payment(uuid, numeric, date, text) security definer set search_path = public;
revoke all on function public.record_receivable_payment(uuid, numeric, date, text) from public, anon;
grant execute on function public.record_receivable_payment(uuid, numeric, date, text) to authenticated;

-- 2) Invoices table + RLS
create table if not exists public.invoices (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  invoice_number text not null,
  customer_name text not null,
  customer_phone text not null default '',
  customer_address text not null default '',
  issue_date date not null default current_date,
  due_date date,
  items jsonb not null default '[]'::jsonb,
  discount numeric(14,2) not null default 0 check (discount >= 0),
  tax_percent numeric(5,2) not null default 0 check (tax_percent >= 0 and tax_percent <= 100),
  subtotal numeric(14,2) not null default 0 check (subtotal >= 0),
  tax_amount numeric(14,2) not null default 0 check (tax_amount >= 0),
  total_amount numeric(14,2) not null check (total_amount >= 0),
  status text not null default 'draft' check (status in ('draft', 'sent', 'paid', 'cancelled')),
  notes text not null default '',
  receivable_id uuid references public.receivables(id) on delete set null,
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id) default auth.uid()
);

create index if not exists invoices_company_date_idx on public.invoices(company_id, issue_date desc);
create unique index if not exists invoices_company_number_idx on public.invoices(company_id, invoice_number);

alter table public.invoices enable row level security;

drop policy if exists "Members can read invoices" on public.invoices;
create policy "Members can read invoices" on public.invoices
for select to authenticated using (company_id = public.current_company_id());

drop policy if exists "Members can insert invoices" on public.invoices;
create policy "Members can insert invoices" on public.invoices
for insert to authenticated with check (company_id = public.current_company_id() and created_by = auth.uid());

drop policy if exists "Members can update invoices" on public.invoices;
create policy "Members can update invoices" on public.invoices
for update to authenticated using (company_id = public.current_company_id())
with check (company_id = public.current_company_id());

drop policy if exists "Admins can delete invoices" on public.invoices;
create policy "Admins can delete invoices" on public.invoices
for delete to authenticated using (company_id = public.current_company_id() and public.current_user_role() = 'admin');
