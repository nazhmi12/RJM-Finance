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
  username text,
  email text,
  role text not null default 'staff' check (role in ('admin', 'staff')),
  is_superadmin boolean not null default false,
  created_at timestamptz not null default now()
);

create unique index if not exists profiles_username_ci_unique
  on public.profiles(lower(username)) where username is not null;
create unique index if not exists profiles_single_superadmin_unique
  on public.profiles(is_superadmin) where is_superadmin;
drop index if exists public.profiles_one_admin_unique;

-- Disable public signups in Supabase; the first dashboard-created user becomes Superadmin.
-- GoTrue writes app_metadata after INSERT in the same transaction.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public
as $$
declare
  v_company_id uuid;
  v_full_name text;
  v_role text;
  v_username text;
  v_app_metadata jsonb;
  v_is_superadmin boolean := false;
begin
  if exists (select 1 from public.profiles where user_id = new.id) then
    return new;
  end if;

  select raw_app_meta_data into v_app_metadata
  from auth.users
  where id = new.id;

  v_role := v_app_metadata->>'rjm_account_type';
  if v_role is null then
    if exists (select 1 from public.profiles where role = 'admin') then
      raise exception 'Pendaftaran publik dinonaktifkan. Hubungi Admin RJM.';
    end if;
    v_role := 'admin';
  elsif v_role not in ('admin', 'staff') then
    raise exception 'Tipe akun tidak valid.';
  end if;

  v_full_name := coalesce(
    nullif(btrim(new.raw_user_meta_data->>'full_name'), ''),
    split_part(coalesce(new.email, ''), '@', 1)
  );

  v_username := lower(coalesce(
    nullif(btrim(new.raw_user_meta_data->>'username'), ''),
    split_part(coalesce(new.email, ''), '@', 1)
  ));

  if v_role = 'admin' then
    if v_username !~ '^[a-z0-9._-]{3,32}$' then
      raise exception 'Username Admin tidak valid.';
    end if;
    if exists (select 1 from public.profiles where role = 'admin') then
      raise exception 'Admin utama sudah dibuat.';
    end if;
    v_is_superadmin := true;
  elsif not exists (select 1 from public.profiles where role = 'admin') then
    raise exception 'Admin utama harus dibuat sebelum akun Karyawan.';
  end if;

  select id into v_company_id
  from public.companies
  where name = 'CV Rizky Jaya Mandiri'
  order by created_at, id
  limit 1;
  if v_company_id is null then
    insert into public.companies(name)
    values ('CV Rizky Jaya Mandiri')
    returning id into v_company_id;
  end if;

  insert into public.profiles(user_id, company_id, full_name, username, email, role, is_superadmin)
  values (
    new.id,
    v_company_id,
    v_full_name,
    case when v_role = 'admin' then v_username else null end,
    new.email,
    v_role,
    v_is_superadmin
  )
  on conflict (user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create constraint trigger on_auth_user_created
after insert or update of raw_app_meta_data on auth.users
deferrable initially deferred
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
  created_by uuid references auth.users(id) on delete set null default auth.uid()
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
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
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
  created_by uuid references auth.users(id) on delete set null default auth.uid()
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

revoke all on public.profiles from anon, authenticated;
grant usage on schema public to service_role;
grant select on public.profiles to authenticated, service_role;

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

-- 5) Invoicing / Faktur Tagihan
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
  created_by uuid references auth.users(id) on delete set null default auth.uid()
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

-- 6) Audit log: changes are captured in the database and readable by admins only.
create table if not exists public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  actor_user_id uuid references auth.users(id) on delete set null,
  actor_name text not null,
  action text not null check (action in ('insert', 'update', 'delete')),
  entity_type text not null,
  entity_id text,
  description text not null,
  created_at timestamptz not null default now()
);

create index if not exists activity_logs_company_created_idx
  on public.activity_logs(company_id, created_at desc);

alter table public.activity_logs enable row level security;

drop policy if exists "Admins can view company activity logs" on public.activity_logs;
create policy "Admins can view company activity logs" on public.activity_logs
for select to authenticated
using (
  company_id = public.current_company_id()
  and public.current_user_role() = 'admin'
);

revoke all on public.activity_logs from anon, authenticated;
grant select on public.activity_logs to authenticated;

create or replace function public.log_company_activity()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row jsonb;
  v_old jsonb;
  v_company_id uuid;
  v_actor_user_id uuid;
  v_actor_name text;
  v_actor_profile_name text;
  v_action text;
  v_entity_type text;
  v_entity_id text;
  v_description text;
  v_customer_name text;
begin
  v_actor_user_id := auth.uid();

  if tg_op = 'DELETE' then
    v_row := to_jsonb(old);
  else
    v_row := to_jsonb(new);
  end if;

  if tg_op = 'UPDATE' then
    v_old := to_jsonb(old);
    if v_row = v_old then
      return new;
    end if;
    if tg_table_name = 'receivables'
      and v_row - 'paid_amount' - 'status' = v_old - 'paid_amount' - 'status' then
      return new;
    end if;
  end if;

  if tg_table_name = 'profiles' then
    v_entity_type := 'akses';
    v_entity_id := new.user_id::text;
    v_actor_user_id := coalesce(v_actor_user_id, new.user_id);
    if tg_op = 'INSERT' then
      v_company_id := new.company_id;
      v_action := 'insert';
      v_actor_name := new.full_name;
      v_description := 'Akun ' || coalesce(new.full_name, 'Pengguna')
        || ' terhubung ke perusahaan sebagai '
        || case when new.role = 'admin' then 'Admin' else 'Karyawan' end;
    else
      if old.role is not distinct from new.role
        and old.company_id is not distinct from new.company_id then
        return new;
      end if;
      v_company_id := coalesce(new.company_id, old.company_id);
      v_action := 'update';
      if old.role is distinct from new.role then
        v_description := 'Mengubah peran ' || coalesce(new.full_name, 'Pengguna')
          || ' menjadi ' || case when new.role = 'admin' then 'Admin' else 'Karyawan' end;
      else
        v_description := 'Memperbarui perusahaan untuk akun ' || coalesce(new.full_name, 'Pengguna');
      end if;
    end if;
  else
    v_company_id := (v_row->>'company_id')::uuid;
    v_action := lower(tg_op);
    v_entity_id := coalesce(v_row->>'id', v_row->>'user_id');

    if tg_table_name = 'transactions' then
      if tg_op = 'INSERT' and v_row->>'category' = 'Pelunasan piutang' then
        return new;
      end if;
      v_entity_type := 'transaksi';
      v_description := 'Transaksi '
        || case when v_row->>'type' = 'income' then 'pemasukan' else 'pengeluaran' end
        || ': ' || coalesce(v_row->>'description', '');
    elsif tg_table_name = 'receivables' then
      v_entity_type := 'piutang';
      v_description := 'Piutang ' || coalesce(v_row->>'customer_name', '')
        || ' — ' || coalesce(v_row->>'description', '');
    elsif tg_table_name = 'receivable_payments' then
      v_entity_type := 'pembayaran';
      select customer_name into v_customer_name
      from public.receivables
      where id = (v_row->>'receivable_id')::uuid;
      v_description := 'Pembayaran piutang '
        || coalesce(v_customer_name, 'pelanggan')
        || ' sebesar Rp ' || coalesce(v_row->>'amount', '0');
    elsif tg_table_name = 'invoices' then
      v_entity_type := 'invoice';
      v_description := 'Invoice ' || coalesce(v_row->>'invoice_number', '')
        || ' untuk ' || coalesce(v_row->>'customer_name', '');
    else
      return null;
    end if;
  end if;

  if v_company_id is null then
    return null;
  end if;

  select full_name into v_actor_profile_name
  from public.profiles
  where user_id = v_actor_user_id;

  insert into public.activity_logs (
    company_id,
    actor_user_id,
    actor_name,
    action,
    entity_type,
    entity_id,
    description
  ) values (
    v_company_id,
    v_actor_user_id,
    coalesce(nullif(v_actor_name, ''), nullif(v_actor_profile_name, ''), 'Sistem'),
    v_action,
    v_entity_type,
    v_entity_id,
    v_description
  );

  return null;
end;
$$;

revoke all on function public.log_company_activity() from public, anon, authenticated;
revoke all on function public.handle_new_user() from public, anon, authenticated;

drop trigger if exists transactions_activity_log on public.transactions;
create trigger transactions_activity_log
after insert or update or delete on public.transactions
for each row execute function public.log_company_activity();

drop trigger if exists receivables_activity_log on public.receivables;
create trigger receivables_activity_log
after insert or update or delete on public.receivables
for each row execute function public.log_company_activity();

drop trigger if exists receivable_payments_activity_log on public.receivable_payments;
create trigger receivable_payments_activity_log
after insert or update or delete on public.receivable_payments
for each row execute function public.log_company_activity();

drop trigger if exists invoices_activity_log on public.invoices;
create trigger invoices_activity_log
after insert or update or delete on public.invoices
for each row execute function public.log_company_activity();

drop trigger if exists profiles_activity_log on public.profiles;
create trigger profiles_activity_log
after insert or update of role, company_id on public.profiles
for each row execute function public.log_company_activity();

drop function if exists public.transfer_primary_admin(uuid, uuid);
create or replace function public.set_team_member_role(
  p_actor_user_id uuid,
  p_target_user_id uuid,
  p_role text
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor_is_superadmin boolean;
  v_target_is_superadmin boolean;
begin
  if p_actor_user_id = p_target_user_id then
    raise exception 'Role akun yang sedang digunakan tidak dapat diubah.';
  end if;

  if p_role is null or p_role not in ('admin', 'staff') then
    raise exception 'Role yang diminta tidak valid.';
  end if;

  select is_superadmin into v_actor_is_superadmin
  from public.profiles
  where user_id = p_actor_user_id and role = 'admin'
  for update;
  if not found then
    raise exception 'Hanya Admin yang dapat mengubah role.';
  end if;

  select is_superadmin into v_target_is_superadmin
  from public.profiles
  where user_id = p_target_user_id
  for update;
  if not found then
    raise exception 'Akun pengguna tidak ditemukan.';
  end if;

  if v_target_is_superadmin and not coalesce(v_actor_is_superadmin, false) then
    raise exception 'Akun Superadmin dilindungi dan hanya dapat dikelola oleh Superadmin.';
  end if;

  perform set_config('request.jwt.claim.sub', p_actor_user_id::text, true);

  update public.profiles
  set role = p_role
  where user_id = p_target_user_id;
  if not found then
    raise exception 'Gagal mengubah role pengguna.';
  end if;
end;
$$;

revoke all on function public.set_team_member_role(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.set_team_member_role(uuid, uuid, text) to service_role;
grant insert on public.activity_logs to service_role;

create or replace function public.prevent_superadmin_deletion()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if exists (
    select 1
    from public.profiles
    where user_id = old.id and is_superadmin
  ) then
    raise exception 'Akun Superadmin tidak dapat dihapus.';
  end if;
  return old;
end;
$$;

revoke all on function public.prevent_superadmin_deletion() from public, anon, authenticated;
drop trigger if exists prevent_primary_admin_deletion on auth.users;
drop function if exists public.prevent_primary_admin_deletion();
drop trigger if exists prevent_admin_account_deletion on auth.users;
drop function if exists public.prevent_admin_account_deletion();
drop trigger if exists prevent_superadmin_deletion on auth.users;
create trigger prevent_superadmin_deletion
before delete on auth.users
for each row execute function public.prevent_superadmin_deletion();
