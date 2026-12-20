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

-- Register the private local renderers only in the isolated database.
update foreverlink_private.template_releases
set origin='https://localhost', base_url='https://localhost/templates/'||template_key||'/v2/',
    release_identity='local-dev-'||template_key||'-v2', verified_at=clock_timestamp(), enabled=true
where template_key in ('missing-you-oclock', 'make-some-wishes', 'birthday-book', 'birthday-airmail', 'birthday-picnic', 'a-year-together', 'girlfriend-board-exam', 'boyfriend-board-exam', 'all-our-sundays', 'for-those-days', 'the-rose-i-kept', 'im-sorry-for-her', 'im-sorry-for-him') and template_version=2
  and not enabled and release_identity='pending-publication';

do $$
begin
 if (select count(*) from foreverlink_private.template_releases
     where template_key in ('missing-you-oclock', 'make-some-wishes', 'birthday-book', 'birthday-airmail', 'birthday-picnic', 'a-year-together', 'girlfriend-board-exam', 'boyfriend-board-exam', 'all-our-sundays', 'for-those-days', 'the-rose-i-kept', 'im-sorry-for-her', 'im-sorry-for-him') and template_version=2 and enabled
       and origin='https://localhost' and base_url='https://localhost/templates/'||template_key||'/v2/'
       and release_identity='local-dev-'||template_key||'-v2' and schema_version=2 and adapter_version=1
       and verified_at is not null) <> 13 then
   raise exception 'Local gift template registry drift detected.';
 end if;
end $$;

with preset as (
 select d, ord from jsonb_array_elements(:'stories'::jsonb) with ordinality as gifts(d, ord)
), listing as (
 insert into foreverlink_private.products
  (id,title,slug,template_key,template_version,kind,price_minor,currency,hosting_months,published,position,
   tagline,sub_description,personalization_description,demo_url,catalog_label,feature_badges,categories,search_keywords,image_url,image_alt)
 select 'local-'||(d->>'slug'), d->>'title', d->>'slug', d->>'slug', 2, 'paid', (d->>'price_minor')::integer,'INR',
   (d->>'hosting_months')::integer,true,101+ord,d->>'tagline',d->>'sub_description',d->>'personalization_description',d->>'demo_url',
   d->>'catalog_label',d->'feature_badges',array(select jsonb_array_elements_text(d->'categories')),d->>'search_keywords',
   '/assets/store/'||(d->>'slug')||'.webp',d->>'alt'
 from preset on conflict(id) do nothing returning id,slug,image_url,image_alt
)
insert into foreverlink_private.catalog_media(id,product_id,status,url,legacy_url,alt,filename,ready_at)
 select (d->>'cover_id')::uuid,id,'ready',image_url,image_url,image_alt,slug||'.webp',now()
 from listing join preset on slug=d->>'slug';

-- Miles Apart is only enabled on this isolated recipient host.
update foreverlink_private.template_releases
set origin='https://localhost',base_url='https://localhost/templates/miles-apart/v2/',
    release_identity='local-dev-miles-apart-v2',verified_at=clock_timestamp(),enabled=true
where template_key='miles-apart' and template_version=2 and not enabled and release_identity='pending-publication';

do $$
begin
 if not exists(select 1 from foreverlink_private.template_releases where template_key='miles-apart' and template_version=2
   and origin='https://localhost' and base_url='https://localhost/templates/miles-apart/v2/' and release_identity='local-dev-miles-apart-v2'
   and schema_version=2 and adapter_version=1 and verified_at is not null) then
  raise exception 'Local Miles Apart template registry drift detected.';
 end if;
end $$;

-- Use the same defaults as Add gift. Upgrade only the original checkout
-- fixture, so restarting the stack never republishes or resets an edited gift.
with preset as (select :'miles'::jsonb as d), listing as (
 insert into foreverlink_private.products as current_product
  (id,title,slug,template_key,template_version,kind,price_minor,currency,hosting_months,published,position,
   tagline,sub_description,personalization_description,demo_url,catalog_label,feature_badges,categories,search_keywords,image_url,image_alt)
 select 'local-miles-apart',d->>'title',d->>'slug','miles-apart',2,'paid',(d->>'price_minor')::integer,'INR',
   (d->>'hosting_months')::integer,true,101,d->>'tagline',d->>'sub_description',d->>'personalization_description',d->>'demo_url',
   d->>'catalog_label',d->'feature_badges',array(select jsonb_array_elements_text(d->'categories')),d->>'search_keywords',
   '/assets/store/miles-apart.webp','A couple embracing beside a suitcase at the airport'
 from preset
 on conflict(id) do nothing
 returning id,image_url,image_alt
)
insert into foreverlink_private.catalog_media(id,product_id,status,url,legacy_url,alt,filename,ready_at)
 select '72ee6d64-7954-4bc5-857a-92cf93c7a5c7',id,'ready',image_url,image_url,image_alt,'miles-apart.webp',now()
 from listing;

-- Our evening is only enabled on this isolated recipient host.
update foreverlink_private.template_releases
set origin='https://localhost',base_url='https://localhost/templates/our-evening/v2/',
    release_identity='local-dev-our-evening-v2',verified_at=clock_timestamp(),enabled=true
where template_key='our-evening' and template_version=2 and not enabled and release_identity='pending-publication';

do $$
begin
 if not exists(select 1 from foreverlink_private.template_releases where template_key='our-evening' and template_version=2
   and origin='https://localhost' and base_url='https://localhost/templates/our-evening/v2/' and release_identity='local-dev-our-evening-v2'
   and schema_version=2 and adapter_version=1 and verified_at is not null) then
  raise exception 'Local Our evening template registry drift detected.';
 end if;
end $$;

-- Use the same defaults as Add gift. Upgrade only the original checkout
-- fixture, so restarting the stack never republishes or resets an edited gift.
with preset as (select :'evening'::jsonb as d), listing as (
 insert into foreverlink_private.products as current_product
  (id,title,slug,template_key,template_version,kind,price_minor,currency,hosting_months,published,position,
   tagline,sub_description,personalization_description,demo_url,catalog_label,feature_badges,categories,search_keywords,image_url,image_alt)
 select 'local-our-evening',d->>'title',d->>'slug','our-evening',2,'paid',(d->>'price_minor')::integer,'INR',
   (d->>'hosting_months')::integer,true,100,d->>'tagline',d->>'sub_description',d->>'personalization_description',d->>'demo_url',
   d->>'catalog_label',d->'feature_badges',array(select jsonb_array_elements_text(d->'categories')),d->>'search_keywords',
   '/assets/store/our-evening.webp','A couple sharing a hug in the evening light'
 from preset
 on conflict(id) do update set
  price_minor=excluded.price_minor,tagline=excluded.tagline,sub_description=excluded.sub_description,
  personalization_description=excluded.personalization_description,demo_url=excluded.demo_url,catalog_label=excluded.catalog_label,
  feature_badges=excluded.feature_badges,categories=excluded.categories,search_keywords=excluded.search_keywords,
  image_url=excluded.image_url,image_alt=excluded.image_alt,updated_at=now()
 where current_product.slug='our-evening' and current_product.template_key='our-evening'
   and current_product.removed_at is null and current_product.price_minor=10000
   and current_product.tagline='A letter, five little things and three memories.'
   and current_product.demo_url='https://localhost/templates/our-evening/v2/'
   and coalesce(current_product.image_url,'')='' and coalesce(current_product.sub_description,'')=''
   and current_product.categories='{}' and current_product.catalog_label is null
   and not exists(select 1 from foreverlink_private.admin_activity where target_id='local-our-evening')
 returning id,image_url,image_alt
)
insert into foreverlink_private.catalog_media(id,product_id,status,url,legacy_url,alt,filename,ready_at)
 select '1873a7b7-d84d-4258-94f5-9256332e2768',id,'ready',image_url,image_url,image_alt,'our-evening.webp',now()
 from listing;

-- The first Store fixture used the inline preview as its canonical URL.
-- Point only that untouched fixture to the verified v2 address. Store previews
-- continue to use the local bundle and Admin edits take precedence.
update foreverlink_private.products set demo_url=(:'evening'::jsonb)->>'demo_url'
where id='local-our-evening' and template_key='our-evening' and template_version=2
  and slug='our-evening' and removed_at is null
  and demo_url='https://foreverlink.online/gift-previews/our-evening/'
  and not exists(select 1 from foreverlink_private.admin_activity where target_id='local-our-evening');
-- Refresh only the previous default description on the isolated listing.
update foreverlink_private.products
set personalization_description=(:'evening'::jsonb)->>'personalization_description',updated_at=now()
where id='local-our-evening' and slug='our-evening' and removed_at is null
  and personalization_description in (
    'Add both your names and five messages. Upload three photos of your own, each with a caption and a hidden note on the back. Write a letter, three promises and a closing message. You can also protect the gift with a four-digit PIN.',
    'Add both your names and five messages with their times. Upload three photos of your own, each with a caption and a hidden note on the back. Write a letter, three promises and a closing message. You can also protect the gift with a four-digit PIN.'
  )
  and not exists(select 1 from foreverlink_private.admin_activity where target_id='local-our-evening');
commit;
