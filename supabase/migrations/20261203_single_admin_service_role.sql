-- Grant server-side profile reads and provision the first Supabase Auth user as Superadmin.
grant usage on schema public to service_role;
grant select on public.profiles to service_role;

alter table public.profiles
  add column if not exists is_superadmin boolean not null default false;

do $$
declare
  v_superadmin_id uuid;
begin
  if not exists (select 1 from public.profiles where is_superadmin) then
    select user_id into v_superadmin_id
    from public.profiles
    where role = 'admin'
    order by case when lower(coalesce(username, '')) = 'superadmin' then 0 else 1 end,
      created_at,
      user_id
    limit 1;

    if v_superadmin_id is not null then
      update public.profiles
      set is_superadmin = true
      where user_id = v_superadmin_id;
    end if;
  end if;
end;
$$;

create unique index if not exists profiles_single_superadmin_unique
  on public.profiles(is_superadmin) where is_superadmin;

-- GoTrue writes app_metadata after INSERT in the same transaction.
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
for each row execute function public.handle_new_user();
revoke all on function public.handle_new_user() from public, anon, authenticated;

drop index if exists public.profiles_one_admin_unique;

-- Preserve finance history when a Karyawan account is permanently deleted.
alter table public.transactions
  drop constraint if exists transactions_created_by_fkey,
  add constraint transactions_created_by_fkey
    foreign key (created_by) references auth.users(id) on delete set null;

alter table public.receivables
  drop constraint if exists receivables_created_by_fkey,
  add constraint receivables_created_by_fkey
    foreign key (created_by) references auth.users(id) on delete set null;

alter table public.receivable_payments
  drop constraint if exists receivable_payments_created_by_fkey,
  add constraint receivable_payments_created_by_fkey
    foreign key (created_by) references auth.users(id) on delete set null;

alter table public.invoices
  drop constraint if exists invoices_created_by_fkey,
  add constraint invoices_created_by_fkey
    foreign key (created_by) references auth.users(id) on delete set null;

-- Admins can update other users' roles; the current Admin remains unchanged.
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

drop trigger if exists prevent_primary_admin_deletion on auth.users;
drop function if exists public.prevent_primary_admin_deletion();
drop trigger if exists prevent_admin_account_deletion on auth.users;
drop function if exists public.prevent_admin_account_deletion();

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
drop trigger if exists prevent_superadmin_deletion on auth.users;
create trigger prevent_superadmin_deletion
before delete on auth.users
for each row execute function public.prevent_superadmin_deletion();
