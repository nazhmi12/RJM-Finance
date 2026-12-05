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

create table if not exists public.company_invites (
  company_id uuid primary key references public.companies(id) on delete cascade,
  invite_code text not null unique default upper(encode(gen_random_bytes(8), 'hex')),
  created_at timestamptz not null default now()
);

alter table public.company_invites enable row level security;
drop policy if exists "Admins can view company invite code" on public.company_invites;
create policy "Admins can view company invite code" on public.company_invites
for select to authenticated
using (
  company_id = public.current_company_id()
  and public.current_user_role() = 'admin'
);
revoke all on public.company_invites from anon, authenticated;
grant select on public.company_invites to authenticated;

create or replace function public.create_company_invite()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.company_invites(company_id)
  values (new.id)
  on conflict (company_id) do nothing;
  return new;
end;
$$;

revoke all on function public.create_company_invite() from public, anon, authenticated;
drop trigger if exists companies_create_invite on public.companies;
create trigger companies_create_invite
after insert on public.companies
for each row execute function public.create_company_invite();

insert into public.company_invites(company_id)
select id from public.companies
on conflict (company_id) do nothing;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_company_id uuid;
  v_full_name text;
  v_company_name text;
  v_invite_code text;
  v_role text;
begin
  v_full_name := coalesce(
    nullif(btrim(new.raw_user_meta_data->>'full_name'), ''),
    split_part(coalesce(new.email, ''), '@', 1)
  );
  v_invite_code := nullif(upper(btrim(new.raw_user_meta_data->>'invite_code')), '');

  if v_invite_code is null then
    v_company_name := coalesce(
      nullif(btrim(new.raw_user_meta_data->>'company_name'), ''),
      v_full_name || ' Workspace'
    );
    insert into public.companies(name)
    values (v_company_name)
    returning id into v_company_id;
    v_role := 'admin';
  else
    select company_id into v_company_id
    from public.company_invites
    where invite_code = v_invite_code;
    if v_company_id is null then
      raise exception 'Kode undangan tidak valid.';
    end if;
    v_role := 'staff';
  end if;

  insert into public.profiles(user_id, company_id, full_name, role)
  values (new.id, v_company_id, v_full_name, v_role)
  on conflict (user_id) do nothing;
  return new;
end;
$$;

alter function public.handle_new_user() security definer set search_path = public;
revoke all on function public.handle_new_user() from public, anon, authenticated;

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

do $$
declare
  v_profile record;
  v_company_id uuid;
begin
  for v_profile in
    select user_id, full_name
    from public.profiles
    where company_id is null
  loop
    insert into public.companies(name)
    values (coalesce(nullif(btrim(v_profile.full_name), ''), 'Perusahaan') || ' Workspace')
    returning id into v_company_id;

    update public.profiles
    set company_id = v_company_id, role = 'admin'
    where user_id = v_profile.user_id;
  end loop;
end;
$$;
