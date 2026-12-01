create extension if not exists "pgcrypto";

-- 1) Perusahaan dan profil pengguna.
create table if not exists public.companies (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  company_id uuid references public.companies(id) on delete set null,
  full_name text not null default '',
  role text not null default 'staff' check (role in ('admin', 'staff')),
  created_at timestamptz not null default now()
);

-- Profil otomatis dibuat saat user baru ditambahkan melalui Supabase Auth.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  insert into public.profiles(user_id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)))
  on conflict (user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute procedure public.handle_new_user();

create or replace function public.current_company_id()
returns uuid language sql stable security definer set search_path = public
as $$
  select company_id from public.profiles where user_id = auth.uid()
$$;

create or replace function public.current_user_role()
returns text language sql stable security definer set search_path = public
as $$
  select role from public.profiles where user_id = auth.uid()
$$;

-- 2) Transaksi, piutang, dan histori pembayaran.
create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  type text not null check (type in ('income', 'expense')),
  category text not null,
  description text not null,
  amount numeric(14,2) not null check (amount > 0),
  transaction_date date not null default current_date,
  payment_method text default 'Tunai',
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id) default auth.uid()
);

create table if not exists public.receivables (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  customer_name text not null,
  description text not null,
  total_amount numeric(14,2) not null check (total_amount > 0),
  paid_amount numeric(14,2) not null default 0 check (paid_amount >= 0),
  due_date date,
  status text not null default 'unpaid' check (status in ('unpaid', 'partial', 'paid')),
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id) default auth.uid(),
  check (paid_amount <= total_amount)
);

create table if not exists public.receivable_payments (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  receivable_id uuid not null references public.receivables(id) on delete cascade,
  amount numeric(14,2) not null check (amount > 0),
  payment_date date not null default current_date,
  payment_method text default 'Tunai',
  transaction_id uuid references public.transactions(id) on delete set null,
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id) default auth.uid()
);

create index if not exists transactions_company_date_idx on public.transactions(company_id, transaction_date desc);
create index if not exists receivables_company_status_idx on public.receivables(company_id, status);
create index if not exists payments_company_date_idx on public.receivable_payments(company_id, payment_date desc);

-- 3) Pembayaran piutang atomik: pemasukan, histori pembayaran, dan saldo piutang
-- tersimpan dalam satu transaksi database. Jika satu langkah gagal, semua rollback.
create or replace function public.record_receivable_payment(
  p_receivable_id uuid,
  p_amount numeric,
  p_payment_date date,
  p_payment_method text
) returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_company uuid;
  v_customer text;
  v_description text;
  v_total numeric(14,2);
  v_paid numeric(14,2);
  v_new_paid numeric(14,2);
  v_status text;
  v_transaction_id uuid;
begin
  v_company := public.current_company_id();
  if auth.uid() is null or v_company is null then
    raise exception 'Akun belum terhubung ke perusahaan.';
  end if;
  if p_amount is null or p_amount <= 0 then
    raise exception 'Nominal pembayaran harus lebih dari nol.';
  end if;

  select customer_name, description, total_amount, paid_amount
    into v_customer, v_description, v_total, v_paid
  from public.receivables
  where id = p_receivable_id and company_id = v_company
  for update;

  if not found then raise exception 'Piutang tidak ditemukan.'; end if;
  if v_paid + p_amount > v_total then raise exception 'Pembayaran melebihi sisa piutang.'; end if;

  v_new_paid := v_paid + p_amount;
  v_status := case when v_new_paid = v_total then 'paid' else 'partial' end;

  insert into public.transactions(company_id, type, category, description, amount, transaction_date, payment_method, created_by)
  values (v_company, 'income', 'Pelunasan piutang',
    'Pembayaran ' || v_customer || ' — ' || v_description,
    p_amount, coalesce(p_payment_date, current_date), coalesce(p_payment_method, 'Tunai'), auth.uid())
  returning id into v_transaction_id;

  insert into public.receivable_payments(company_id, receivable_id, amount, payment_date, payment_method, transaction_id, created_by)
  values (v_company, p_receivable_id, p_amount, coalesce(p_payment_date, current_date),
    coalesce(p_payment_method, 'Tunai'), v_transaction_id, auth.uid());

  update public.receivables
  set paid_amount = v_new_paid, status = v_status
  where id = p_receivable_id and company_id = v_company;

  return v_transaction_id;
end;
$$;

revoke all on function public.record_receivable_payment(uuid,numeric,date,text) from public;
grant execute on function public.record_receivable_payment(uuid,numeric,date,text) to authenticated;

-- 4) RLS: setiap pengguna hanya melihat data perusahaannya.
alter table public.companies enable row level security;
alter table public.profiles enable row level security;
alter table public.transactions enable row level security;
alter table public.receivables enable row level security;
alter table public.receivable_payments enable row level security;

drop policy if exists "Company members can view company" on public.companies;
create policy "Company members can view company" on public.companies
for select to authenticated using (id = public.current_company_id());

drop policy if exists "Users can view company profiles" on public.profiles;
create policy "Users can view company profiles" on public.profiles
for select to authenticated using (company_id = public.current_company_id() or user_id = auth.uid());

drop policy if exists "Admins can update company profiles" on public.profiles;
create policy "Admins can update company profiles" on public.profiles
for update to authenticated using (
  company_id = public.current_company_id() and public.current_user_role() = 'admin'
) with check (company_id = public.current_company_id());

drop policy if exists "Members can read transactions" on public.transactions;
create policy "Members can read transactions" on public.transactions
for select to authenticated using (company_id = public.current_company_id());

drop policy if exists "Members can insert transactions" on public.transactions;
create policy "Members can insert transactions" on public.transactions
for insert to authenticated with check (company_id = public.current_company_id() and created_by = auth.uid());

drop policy if exists "Admins can update transactions" on public.transactions;
create policy "Admins can update transactions" on public.transactions
for update to authenticated using (company_id = public.current_company_id() and public.current_user_role() = 'admin')
with check (company_id = public.current_company_id());

drop policy if exists "Admins can delete transactions" on public.transactions;
create policy "Admins can delete transactions" on public.transactions
for delete to authenticated using (company_id = public.current_company_id() and public.current_user_role() = 'admin');

drop policy if exists "Members can read receivables" on public.receivables;
create policy "Members can read receivables" on public.receivables
for select to authenticated using (company_id = public.current_company_id());

drop policy if exists "Members can insert receivables" on public.receivables;
create policy "Members can insert receivables" on public.receivables
for insert to authenticated with check (company_id = public.current_company_id() and created_by = auth.uid());

drop policy if exists "Members can update receivables" on public.receivables;
create policy "Members can update receivables" on public.receivables
for update to authenticated using (company_id = public.current_company_id())
with check (company_id = public.current_company_id());

drop policy if exists "Admins can delete receivables" on public.receivables;
create policy "Admins can delete receivables" on public.receivables
for delete to authenticated using (company_id = public.current_company_id() and public.current_user_role() = 'admin');

drop policy if exists "Members can read payments" on public.receivable_payments;
create policy "Members can read payments" on public.receivable_payments
for select to authenticated using (company_id = public.current_company_id());

-- Insert pembayaran dilakukan melalui RPC agar tidak bisa membuat histori tanpa
-- transaksi pemasukan atau mengubah saldo piutang secara terpisah.
