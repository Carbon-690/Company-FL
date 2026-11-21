-- LOCAL DEVELOPMENT ONLY. Never include this file in production migrations.
-- The caller must explicitly set this session guard on the disposable stack:
-- SET foreverlink.local_development = 'isolated-local-only';
begin;
do $$
begin
 if current_setting('foreverlink.local_development',true) is distinct from 'isolated-local-only' then
  raise exception 'Local seed requires an explicitly authorized disposable local database session.';
 end if;
end $$;

create table if not exists foreverlink_private.local_environment (
 singleton boolean primary key default true check(singleton),
 marker text not null check(marker='FOREVERLINK-ISOLATED-LOCAL-ONLY'),
 database_name text not null,
 runtime_origin text not null check(runtime_origin='https://localhost'),
 enabled boolean not null default true,
 installed_at timestamptz not null default clock_timestamp()
);
alter table foreverlink_private.local_environment enable row level security;
revoke all on foreverlink_private.local_environment from public,anon,authenticated,service_role;
comment on table foreverlink_private.local_environment is 'Disposable development stack marker. Never copy this table or local capture RPC to a hosted environment.';

do $$
declare worker_job record; project_secret uuid;
begin
 -- A restart validates existing local identities and leaves every release state
 -- unchanged, including deliberate revocation. Drift requires an explicit reset.
 if exists(select 1 from foreverlink_private.local_environment where singleton) then
  if not exists(select 1 from foreverlink_private.local_environment where singleton and enabled and marker='FOREVERLINK-ISOLATED-LOCAL-ONLY' and database_name=current_database() and runtime_origin='https://localhost') then
   raise exception 'Existing local marker is disabled or does not match this database.';
  end if;
  if exists(select 1 from unnest(array['hold-me-close','promises-i-made','warm-of-kiss','melody-secret','valentine-edition']) k
   where not exists(select 1 from foreverlink_private.template_releases r where r.template_key=k and r.template_version=2 and r.schema_version=2 and r.adapter_version=1
    and r.origin='https://localhost' and r.base_url='https://localhost/templates/'||k||'/v2/' and r.release_identity='local-dev-'||k||'-v2' and r.verified_at is not null)) then
   raise exception 'Local template registry drift detected; restart will not rewrite bound releases.';
  end if;
  return;
 end if;
 if exists(select 1 from foreverlink_private.orders) or exists(select 1 from foreverlink_private.payments) or exists(select 1 from foreverlink_private.artifacts) then
  raise exception 'Initial local seed requires a fresh database with no orders, payments or artifacts.';
 end if;
 insert into foreverlink_private.local_environment(singleton,marker,database_name,runtime_origin)
 values(true,'FOREVERLINK-ISOLATED-LOCAL-ONLY',current_database(),'https://localhost');
 -- Disable first: the real immutability trigger checks OLD.enabled. The initial
 -- fresh-database guard ensures no existing artifact is being rebound.
 update foreverlink_private.template_releases set enabled=false
 where template_version=2 and template_key in ('hold-me-close','promises-i-made','warm-of-kiss','melody-secret','valentine-edition');
 update foreverlink_private.template_releases
 set origin='https://localhost',base_url='https://localhost/templates/'||template_key||'/v2/',
     release_identity='local-dev-'||template_key||'-v2',verified_at=clock_timestamp(),enabled=true
 where template_version=2 and template_key in ('hold-me-close','promises-i-made','warm-of-kiss','melody-secret','valentine-edition');
 -- The local Node runtime polls the genuine worker; cron must never call a host.
 if to_regclass('cron.job') is not null then
  for worker_job in select jobid from cron.job where jobname='foreverlink-worker' loop
   perform cron.unschedule(worker_job.jobid);
  end loop;
 end if;
 select id into project_secret from vault.secrets where name='foreverlink_project_url';
 if project_secret is not null then perform vault.update_secret(project_secret,'http://127.0.0.1:1'); end if;
end $$;
-- A newly added template can be enabled in a previously seeded local stack.
-- Update only its disabled, unbound placeholder; leave existing releases intact.
update foreverlink_private.template_releases
set origin='https://localhost',base_url='https://localhost/templates/night-sky-love/v2/',
    release_identity='local-dev-night-sky-love-v2',verified_at=clock_timestamp(),enabled=true
where template_key='night-sky-love' and template_version=2 and not enabled and release_identity='pending-publication';

do $$
begin
 if not exists(select 1 from foreverlink_private.template_releases where template_key='night-sky-love' and template_version=2
   and origin='https://localhost' and base_url='https://localhost/templates/night-sky-love/v2/' and release_identity='local-dev-night-sky-love-v2'
   and schema_version=2 and adapter_version=1 and verified_at is not null) then
  raise exception 'Local NightSkyLove template registry drift detected.';
 end if;
end $$;

-- Local fixture only. A separate storefront release sets the real listing.
insert into foreverlink_private.products(id,title,slug,template_key,template_version,kind,price_minor,currency,hosting_months,published,position,tagline,demo_url)
values('local-night-sky-love','NightSkyLove','night-sky-love','night-sky-love',2,'free',0,'INR',null,true,99,
       'Follow the stars through your story and memories.','https://localhost/templates/night-sky-love/v2/')
on conflict(id) do nothing;
commit;
