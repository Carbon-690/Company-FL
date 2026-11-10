-- Supabase Auth owns identity and verified email. This table stores only
-- customer-editable profile information, never credentials or privileges.
create schema if not exists foreverlink_private;
revoke all on schema foreverlink_private from public, anon, authenticated;
grant usage on schema foreverlink_private to authenticated;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique default ('fl_' || replace(gen_random_uuid()::text, '-', '')),
  display_name text,
  whatsapp_number text,
  whatsapp_verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_username_format check (username ~ '^fl_[0-9a-f]{32}$'),
  constraint profiles_display_name_format check (
    display_name is null or (
      display_name = btrim(display_name)
      and char_length(display_name) between 1 and 80
    )
  ),
  constraint profiles_whatsapp_number_format check (
    whatsapp_number is null or whatsapp_number ~ '^\+[1-9][0-9]{7,14}$'
  ),
  constraint profiles_whatsapp_verification_requires_number check (
    whatsapp_verified_at is null or whatsapp_number is not null
  )
);

comment on table public.profiles is 'Private customer profile; verified email and identities remain in auth.users.';
comment on column public.profiles.username is 'Immutable system-generated customer reference; not a login credential.';
comment on column public.profiles.whatsapp_number is 'Optional international E.164 number; storing it does not verify it or opt in to messaging.';
comment on column public.profiles.whatsapp_verified_at is 'Reserved for a future trusted verification workflow. Customers cannot set this.';

create function foreverlink_private.has_verified_email()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from auth.users
    where id = (select auth.uid())
      and email is not null
      and email_confirmed_at is not null
      and not is_anonymous
  );
$$;
revoke all on function foreverlink_private.has_verified_email() from public, anon, authenticated;
grant execute on function foreverlink_private.has_verified_email() to authenticated;

alter table public.profiles enable row level security;
revoke all on table public.profiles from public, anon, authenticated;
grant select on table public.profiles to authenticated;
grant update (display_name, whatsapp_number) on table public.profiles to authenticated;

create policy profiles_select_own_verified
on public.profiles for select to authenticated
using (
  id = (select auth.uid())
  and (select foreverlink_private.has_verified_email())
);

create policy profiles_update_own_verified
on public.profiles for update to authenticated
using (
  id = (select auth.uid())
  and (select foreverlink_private.has_verified_email())
)
with check (
  id = (select auth.uid())
  and (select foreverlink_private.has_verified_email())
);

create function foreverlink_private.create_customer_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id) values (new.id);
  return new;
end;
$$;
revoke all on function foreverlink_private.create_customer_profile() from public, anon, authenticated;

create trigger on_auth_user_created_profile
after insert on auth.users
for each row execute function foreverlink_private.create_customer_profile();

create function foreverlink_private.guard_customer_profile_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  -- Keep references and creation dates stable even for other future callers.
  if new.id is distinct from old.id
     or new.username is distinct from old.username
     or new.created_at is distinct from old.created_at then
    raise exception 'Account identity, username and creation date cannot be changed.'
      using errcode = '23514';
  end if;
  if new.whatsapp_number is distinct from old.whatsapp_number then
    new.whatsapp_verified_at := null;
  end if;
  new.updated_at := clock_timestamp();
  return new;
end;
$$;
revoke all on function foreverlink_private.guard_customer_profile_update() from public, anon, authenticated;

create trigger before_customer_profile_update
before update on public.profiles
for each row execute function foreverlink_private.guard_customer_profile_update();

-- Covers accounts created before this migration without adopting email matches
-- or user-editable metadata as account identity.
insert into public.profiles (id)
select id from auth.users
on conflict (id) do nothing;
