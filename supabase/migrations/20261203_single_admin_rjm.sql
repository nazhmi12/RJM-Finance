-- Consolidate legacy workspaces into RJM and restrict account creation to the
-- protected server-side bootstrap/admin endpoints.
alter table public.profiles
  add column if not exists username text,
  add column if not exists email text;

drop trigger if exists transactions_activity_log on public.transactions;
drop trigger if exists receivables_activity_log on public.receivables;
drop trigger if exists receivable_payments_activity_log on public.receivable_payments;
drop trigger if exists invoices_activity_log on public.invoices;
drop trigger if exists profiles_activity_log on public.profiles;
drop trigger if exists companies_create_invite on public.companies;

drop function if exists public.create_company_invite();
drop table if exists public.company_invites;

do $$
declare
  v_company_id uuid;
begin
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

  update public.profiles p
  set company_id = v_company_id,
      role = case when p.role = 'admin' and p.username is null then 'staff' else p.role end,
      email = coalesce(p.email, u.email)
  from auth.users u
  where u.id = p.user_id;

  update public.transactions set company_id = v_company_id;
  update public.receivables set company_id = v_company_id;
  update public.receivable_payments set company_id = v_company_id;
  update public.invoices set company_id = v_company_id;
  update public.activity_logs set company_id = v_company_id;
end;
$$;

create unique index if not exists profiles_username_ci_unique
  on public.profiles(lower(username)) where username is not null;
create unique index if not exists profiles_one_admin_unique
  on public.profiles(role) where role = 'admin';

-- Defer provisioning until GoTrue has written app_metadata in the same transaction.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_company_id uuid;
  v_full_name text;
  v_role text;
  v_username text;
  v_app_metadata jsonb;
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

  insert into public.profiles(user_id, company_id, full_name, username, email, role)
  values (
    new.id,
    v_company_id,
    v_full_name,
    case when v_role = 'admin' then v_username else null end,
    new.email,
    v_role
  )
  on conflict (user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create constraint trigger on_auth_user_created
after insert or update of raw_app_meta_data on auth.users
deferrable initially deferred
for each row execute function public.handle_new_user();
revoke all on function public.handle_new_user() from public, anon, authenticated;

alter table public.profiles enable row level security;
drop policy if exists "Admins can update company profiles" on public.profiles;
revoke all on public.profiles from anon, authenticated;
grant usage on schema public to service_role;
grant select on public.profiles to authenticated, service_role;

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
