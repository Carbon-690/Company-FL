-- Historical migration-stage checks. Current production verification uses production_*.sql.
-- Run as the database owner (for example with Supabase execute_sql or psql).
-- Every fixture and change is rolled back. No pgTAP extension is required.
begin;

insert into auth.users (
  id, instance_id, aud, role, email, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, is_anonymous, created_at, updated_at
)
values
  ('f1000000-0000-4000-8000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'fl-profile-test-owner@example.invalid', now(), '{"provider":"email","providers":["email"]}', '{}', false, now(), now()),
  ('f1000000-0000-4000-8000-000000000002', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'fl-profile-test-other@example.invalid', now(), '{"provider":"email","providers":["email"]}', '{}', false, now(), now()),
  ('f1000000-0000-4000-8000-000000000003', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'fl-profile-test-unverified@example.invalid', null, '{"provider":"email","providers":["email"]}', '{}', false, now(), now());

do $$
begin
  if (select count(*) from public.profiles where id in (
    'f1000000-0000-4000-8000-000000000001',
    'f1000000-0000-4000-8000-000000000002',
    'f1000000-0000-4000-8000-000000000003'
  )) <> 3 then
    raise exception 'Auth signup did not create all three profiles';
  end if;
  if (select count(distinct username) from public.profiles where id in (
    'f1000000-0000-4000-8000-000000000001',
    'f1000000-0000-4000-8000-000000000002',
    'f1000000-0000-4000-8000-000000000003'
  )) <> 3 then
    raise exception 'Generated usernames are not unique';
  end if;
end;
$$;

set local role anon;
do $$
begin
  begin
    perform * from public.profiles;
    raise exception 'Anonymous users could read profiles';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.profiles set display_name = 'Anonymous';
    raise exception 'Anonymous users could write profiles';
  exception when insufficient_privilege then null;
  end;
end;
$$;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"f1000000-0000-4000-8000-000000000003","role":"authenticated"}', true);
do $$
declare changed integer;
begin
  if exists(select 1 from public.profiles) then
    raise exception 'An unverified user could read profiles';
  end if;
  update public.profiles set display_name = 'Unverified' where id = 'f1000000-0000-4000-8000-000000000003';
  get diagnostics changed = row_count;
  if changed <> 0 then raise exception 'An unverified user could edit a profile'; end if;
end;
$$;

select set_config('request.jwt.claims', '{"sub":"f1000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
do $$
declare changed integer;
begin
  if (select count(*) from public.profiles) <> 1 then
    raise exception 'Verified users must see exactly their own profile';
  end if;
  if exists(select 1 from public.profiles where id = 'f1000000-0000-4000-8000-000000000002') then
    raise exception 'Another user profile was visible';
  end if;
  update public.profiles set display_name = 'Other account' where id = 'f1000000-0000-4000-8000-000000000002';
  get diagnostics changed = row_count;
  if changed <> 0 then raise exception 'Another user profile was editable'; end if;

  update public.profiles set display_name = 'Alex', whatsapp_number = '+919876543210'
    where id = 'f1000000-0000-4000-8000-000000000001';
  get diagnostics changed = row_count;
  if changed <> 1 or not exists (
    select 1 from public.profiles where display_name = 'Alex' and whatsapp_number = '+919876543210' and whatsapp_verified_at is null
  ) then raise exception 'Owner profile changes were not saved'; end if;

  update public.profiles set whatsapp_number = null;
  if exists(select 1 from public.profiles where whatsapp_number is not null) then
    raise exception 'An optional WhatsApp number could not be cleared';
  end if;

  begin
    update public.profiles set username = 'fl_00000000000000000000000000000000';
    raise exception 'Customers could change generated usernames';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.profiles set id = 'f1000000-0000-4000-8000-000000000002';
    raise exception 'Customers could change account IDs';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.profiles set created_at = now();
    raise exception 'Customers could change creation dates';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.profiles set updated_at = now();
    raise exception 'Customers could set update timestamps';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.profiles set whatsapp_verified_at = now();
    raise exception 'Customers could mark their number verified';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.profiles (id) values ('f1000000-0000-4000-8000-000000000001');
    raise exception 'Customers could create profile records';
  exception when insufficient_privilege then null;
  end;
  begin
    delete from public.profiles;
    raise exception 'Customers could delete profile records';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.profiles set display_name = repeat('x', 81);
    raise exception 'An overlong display name was accepted';
  exception when check_violation then null;
  end;
  begin
    update public.profiles set display_name = ' ';
    raise exception 'A blank display name was accepted';
  exception when check_violation then null;
  end;
  begin
    update public.profiles set display_name = ' Alex ';
    raise exception 'An untrimmed display name was accepted';
  exception when check_violation then null;
  end;
  begin
    update public.profiles set whatsapp_number = '9876543210';
    raise exception 'A number without a country code was accepted';
  exception when check_violation then null;
  end;
  begin
    update public.profiles set whatsapp_number = '+012345678';
    raise exception 'An invalid country code was accepted';
  exception when check_violation then null;
  end;
  begin
    update public.profiles set whatsapp_number = '+1234567890123456';
    raise exception 'An overlong phone number was accepted';
  exception when check_violation then null;
  end;
end;
$$;

reset role;
-- Simulate a future trusted verification process, then ensure editing a
-- number cannot carry verification to the replacement.
update public.profiles set whatsapp_number = '+12025550123'
where id = 'f1000000-0000-4000-8000-000000000001';
update public.profiles set whatsapp_verified_at = now()
where id = 'f1000000-0000-4000-8000-000000000001';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"f1000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
update public.profiles set whatsapp_number = '+12025550124'
where id = 'f1000000-0000-4000-8000-000000000001';
do $$
begin
  if exists(select 1 from public.profiles where whatsapp_verified_at is not null) then
    raise exception 'Changing a phone number preserved old verification';
  end if;
end;
$$;
reset role;

rollback;
select 'PASS: signup trigger, verified self access, optional fields, constraints, protected fields and cross-account privacy' as result;
