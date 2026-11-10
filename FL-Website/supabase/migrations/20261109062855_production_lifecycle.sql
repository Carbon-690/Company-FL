-- Production lifecycle, additive to the existing private/API boundary.
-- Apply the community/catalogue migration first (product template/hosting fields).
-- A six-digit support reference is public-facing identification, never authority.
insert into foreverlink_private.migration_backups(name,data)
select 'orders_pre_production',coalesce(jsonb_agg(to_jsonb(o)),'[]'::jsonb) from foreverlink_private.orders o where true on conflict(name) do nothing;
insert into foreverlink_private.migration_backups(name,data)
select 'artifacts_pre_production',coalesce(jsonb_agg(to_jsonb(a)),'[]'::jsonb) from foreverlink_private.artifacts a where true on conflict(name) do nothing;
insert into foreverlink_private.migration_backups(name,data)
select 'custom_tickets_pre_production',coalesce(jsonb_agg(to_jsonb(t)),'[]'::jsonb) from foreverlink_private.custom_tickets t where true on conflict(name) do nothing;
create sequence foreverlink_private.order_support_reference_seq minvalue 100000 maxvalue 999999 start 100000 no cycle;
alter table foreverlink_private.orders add column legacy_reference text;
update foreverlink_private.orders set legacy_reference=reference;
alter table foreverlink_private.orders alter column reference set default nextval('foreverlink_private.order_support_reference_seq')::text;
update foreverlink_private.orders set reference=nextval('foreverlink_private.order_support_reference_seq')::text;
alter table foreverlink_private.orders add constraint orders_support_reference_format check (reference ~ '^[0-9]{6}$');
revoke all on sequence foreverlink_private.order_support_reference_seq from public,anon,authenticated,service_role;
alter table foreverlink_private.orders
  add column fulfilment_status text not null default 'draft' check (fulfilment_status in ('draft','submitted','preparing','ready','released','delivered','failed','cancelled')),
  add column template_version integer not null default 1 check (template_version>0),
  add column hosting_months integer,
  add column hosting_hours integer,
  add column released_at timestamptz,
  add column retention_until timestamptz,
  add column content_cleanup_started_at timestamptz,
  add column final_artifact_url text,
  add column final_artifact_version text,
  add column submitted_at timestamptz;
-- Remove only the legacy monetary shape check; prices are now integer INR paise.
do $$ declare c record; begin
  for c in select conname from pg_constraint where conrelid='foreverlink_private.orders'::regclass and contype='c' and pg_get_constraintdef(oid) like '%amount_minor%' loop
    execute format('alter table foreverlink_private.orders drop constraint %I',c.conname);
  end loop;
end $$;
update foreverlink_private.orders set amount_minor=coalesce(amount_minor,0),currency=coalesce(currency,'INR'),
  hosting_months=case when kind='paid' then 6 end,hosting_hours=case when kind='free' then 24 end,
  fulfilment_status=case when status='CANCELLED' then 'cancelled' when delivered_at is not null then 'delivered' when ready_at is not null then 'ready' when status='PREPARING' then 'preparing' else 'submitted' end,
  submitted_at=created_at;
-- Existing release evidence is authoritative; a READY row alone is not a release.
update foreverlink_private.orders o set released_at=a.released_at,final_artifact_url=a.artifact_url,
  retention_until=o.expires_at+case when o.kind='paid' then interval '7 days' else interval '0' end,
  fulfilment_status=case when o.delivered_at is not null then 'delivered' else 'released' end
from foreverlink_private.artifacts a where a.order_id=o.id and a.released_at is not null;
alter table foreverlink_private.orders alter column amount_minor set not null;
alter table foreverlink_private.orders alter column currency set not null;
alter table foreverlink_private.orders add constraint orders_inr_price check (currency='INR' and amount_minor between 0 and 1000000000 and ((kind='free' and amount_minor=0) or (kind='paid' and amount_minor>0)));
alter table foreverlink_private.orders add constraint orders_hosting_snapshot check ((kind='free' and hosting_hours is not null and hosting_hours=24 and hosting_months is null) or (kind='paid' and hosting_months is not null and hosting_months between 1 and 120 and hosting_hours is null));
alter table foreverlink_private.orders add constraint orders_source_product check ((source='standard' and product_id is not null) or (source='custom' and product_id is null));
create index fl_orders_expiry on foreverlink_private.orders(retention_until) where content_deleted_at is null and released_at is not null;

create table foreverlink_private.personalizations (
  order_id uuid primary key references foreverlink_private.orders(id) on delete restrict,
  schema_version integer not null default 1 check (schema_version>0),
  data jsonb not null default '{}' check (jsonb_typeof(data)='object' and octet_length(data::text)<=60000),
  pin_hash text,
  submitted_at timestamptz,
  locked_at timestamptz,
  updated_at timestamptz not null default now(),
  check (pin_hash is null or pin_hash ~ '^pbkdf2-sha256\$600000\$[a-f0-9]{32}\$[a-f0-9]{64}$')
);
-- Copy first, then clear legacy content so there is one current authority.
insert into foreverlink_private.personalizations(order_id,data,pin_hash,submitted_at,locked_at)
select id,personalization,pin_hash,created_at,created_at from foreverlink_private.orders;
update foreverlink_private.orders set personalization='{}',pin_hash=null;
comment on column foreverlink_private.orders.personalization is 'Legacy compatibility column, intentionally empty. Use personalizations.';
comment on column foreverlink_private.orders.pin_hash is 'Legacy compatibility column, intentionally empty. Use personalizations.';

create table foreverlink_private.uploads (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references foreverlink_private.orders(id) on delete restrict,
  uploaded_by uuid references auth.users(id) on delete set null,
  bucket text not null default 'foreverlink-private' check (bucket='foreverlink-private'),
  path text not null unique,
  filename text not null check (char_length(filename) between 1 and 160),
  content_type text not null check (content_type in ('image/jpeg','image/png','image/webp','audio/mpeg','audio/mp4','video/mp4','application/pdf')),
  size_bytes bigint not null check (size_bytes between 1 and 52428800),
  status text not null default 'pending' check (status in ('pending','ready','delete_pending','deleted')),
  created_at timestamptz not null default now(),
  verified_at timestamptz,
  deleted_at timestamptz,
  upload_expires_at timestamptz not null default now()+interval '2 hours',
  check (path='orders/'||order_id::text||'/'||id::text)
);
create index fl_uploads_order on foreverlink_private.uploads(order_id,status);
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('foreverlink-private','foreverlink-private',false,52428800,array['image/jpeg','image/png','image/webp','audio/mpeg','audio/mp4','video/mp4','application/pdf'])
on conflict(id) do update set public=false,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;
-- No Storage object client policy is added. The API issues bounded signed URLs.
-- Generated bundles have a separate private bucket, inaccessible to customer
-- signed media-upload URLs. Renderer integration owns these object writes.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('foreverlink-artifacts','foreverlink-artifacts',false,52428800,array['text/html','application/javascript','text/javascript','text/css','application/json','image/jpeg','image/png','image/webp','audio/mpeg','audio/mp4','video/mp4','font/woff2'])
on conflict(id) do update set public=false,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;


alter table foreverlink_private.custom_tickets
  add column brief text check (char_length(brief)<=10000),
  add column quote_version integer not null default 0 check (quote_version>=0),
  add column quote_accepted_version integer,
  add column quote_accepted_at timestamptz,
  add column customer_approved_at timestamptz,
  add column customer_approval_note text,
  add column cancellation_resolved_at timestamptz;
alter table foreverlink_private.order_ownership_events add column actor_id uuid references auth.users(id) on delete set null;
alter table foreverlink_private.order_ownership_events add column reason text;
alter table foreverlink_private.jobs add column lease_token uuid;
alter table foreverlink_private.jobs add column max_attempts integer not null default 6 check (max_attempts between 1 and 1000000);
alter table foreverlink_private.delivery_attempts add column job_id uuid references foreverlink_private.jobs(id) on delete set null;
alter table foreverlink_private.delivery_attempts add column attempt_number integer not null default 1;
create unique index fl_delivery_attempt_job on foreverlink_private.delivery_attempts(job_id,attempt_number) where job_id is not null;

alter table foreverlink_private.personalizations enable row level security;
alter table foreverlink_private.uploads enable row level security;
revoke all on foreverlink_private.personalizations,foreverlink_private.uploads from public,anon,authenticated,service_role;

-- Versioned intake adapters, independent from the deferred renderer codebases.
-- Each template deliberately accepts the common media intake shape in v1; its
-- explicit registered limits, rather than live catalogue tier edits, govern it.
create table foreverlink_private.personalization_schemas (
 template_key text not null, version integer not null check(version>0),
 max_photos integer not null check(max_photos between 0 and 12),
 max_videos integer not null check(max_videos between 0 and 3),
 allowed_keys text[] not null,
 primary key(template_key,version)
);
insert into foreverlink_private.personalization_schemas(template_key,version,max_photos,max_videos,allowed_keys) values
 ('melody-secret',1,12,3,array['recipient','sender','message','photos','music','videos','document']),
 ('valentine-edition',1,12,3,array['recipient','sender','message','photos','music','videos','document']),
 ('hold-me-close',1,4,1,array['recipient','sender','message','photos','music','videos','document']),
 ('warm-of-kiss',1,4,1,array['recipient','sender','message','photos','music','videos','document']),
 ('promises-i-made',1,4,1,array['recipient','sender','message','photos','music','videos','document']),
 ('custom',1,12,3,array['recipient','sender','message','photos','music','videos','document']);
alter table foreverlink_private.personalization_schemas enable row level security;
revoke all on foreverlink_private.personalization_schemas from public,anon,authenticated,service_role;

create function foreverlink_private.validate_personalization(p_order uuid,p_data jsonb,p_version integer,p_final boolean default false) returns void
language plpgsql set search_path='' as $$
declare o foreverlink_private.orders%rowtype; x jsonb; k text; u uuid; max_photos integer; max_videos integer; rule foreverlink_private.personalization_schemas%rowtype;
begin
  select * into o from foreverlink_private.orders where id=p_order;
  if not found or p_version is null or p_version<>o.template_version then
    raise exception using errcode='P0001',message='This template personalization version is not supported.';
  end if;
  select * into rule from foreverlink_private.personalization_schemas where template_key=o.template_key and version=p_version;
  if not found then raise exception using errcode='P0001',message='This template personalization version is not supported.'; end if;
  if p_data is null or jsonb_typeof(p_data)<>'object' or octet_length(p_data::text)>60000 or (p_data-rule.allowed_keys)<>'{}'::jsonb then
    raise exception using errcode='P0001',message='Personalization has unsupported fields.';
  end if;
  foreach k in array array['recipient','sender','message'] loop
    if p_data ? k and (jsonb_typeof(p_data->k)<>'string' or char_length(btrim(p_data->>k))>(case when k='message' then 10000 else 120 end)) then
      raise exception using errcode='P0001',message='Personalization text is invalid or too long.';
    end if;
    if p_final and nullif(btrim(p_data->>k),'') is null then raise exception using errcode='P0001',message='Enter the recipient, sender and message before submitting.'; end if;
  end loop;
  max_photos:=rule.max_photos;
  max_videos:=rule.max_videos;
  foreach k in array array['photos','videos'] loop
    if p_data ? k then
      if jsonb_typeof(p_data->k)<>'array' or jsonb_array_length(p_data->k)>(case when k='photos' then max_photos else max_videos end) then raise exception using errcode='P0001',message='Too many media files for this template.'; end if;
      if (select count(*) from jsonb_array_elements(p_data->k))<>(select count(distinct value) from jsonb_array_elements(p_data->k)) then raise exception using errcode='P0001',message='A media file cannot be repeated.'; end if;
      for x in select value from jsonb_array_elements(p_data->k) loop
        if jsonb_typeof(x)<>'string' then raise exception using errcode='P0001',message='Use uploaded file references.'; end if;
        u:=(x#>>'{}')::uuid;
        if not exists(select 1 from foreverlink_private.uploads f where f.id=u and f.order_id=p_order and f.status='ready' and f.content_type like case when k='photos' then 'image/%' else 'video/%' end) then raise exception using errcode='P0001',message='A media file is unavailable or belongs to another order.'; end if;
      end loop;
    end if;
  end loop;
  foreach k in array array['music','document'] loop
    if p_data ? k and p_data->k<>'null'::jsonb then
      if jsonb_typeof(p_data->k)<>'string' then raise exception using errcode='P0001',message='Use uploaded file references.'; end if;
      u:=(p_data->>k)::uuid;
      if not exists(select 1 from foreverlink_private.uploads f where f.id=u and f.order_id=p_order and f.status='ready' and ((k='music' and f.content_type like 'audio/%') or (k='document' and f.content_type='application/pdf'))) then raise exception using errcode='P0001',message='An uploaded file is unavailable or belongs to another order.'; end if;
    end if;
  end loop;
end $$;

alter table foreverlink_private.artifacts
  add column output_bucket text check (output_bucket is null or output_bucket='foreverlink-artifacts'),
  add column output_path text check(output_path is null or (output_path ~ ('^orders/'||order_id::text||'/artifact/[A-Za-z0-9_./-]+$') and output_path not like '%..%')),
  add column renderer_version text,
  add column generated_at timestamptz;
-- Renderer integration will populate private output evidence. No browser action
-- can create this evidence, attach a demo, or claim that generation succeeded.
create function foreverlink_private.release_order(p_order uuid,p_actor uuid,p_version text) returns void
language plpgsql set search_path='' as $$
declare o foreverlink_private.orders%rowtype; t foreverlink_private.custom_tickets%rowtype; a foreverlink_private.artifacts%rowtype; v_now timestamptz:=clock_timestamp(); v_expiry timestamptz;
begin
  select * into t from foreverlink_private.custom_tickets where order_id=p_order for update;
  select * into o from foreverlink_private.orders where id=p_order for update;
  if not found then raise exception using errcode='P0001',message='Order not found.'; end if;
  if o.released_at is not null then
    if o.final_artifact_version is distinct from p_version then raise exception using errcode='P0001',message='Released artifact versions cannot be replaced.'; end if;
    return;
  end if;
  if o.content_deleted_at is not null or o.content_cleanup_started_at is not null or o.fulfilment_status not in ('submitted','preparing','ready') or o.status in ('CANCELLED','CANCELLATION_PENDING') then raise exception using errcode='P0001',message='Order is not releasable.'; end if;
  if o.kind='paid' and not exists(select 1 from foreverlink_private.payments where order_id=o.id and status='captured' and amount_minor=o.amount_minor and currency=o.currency and provider_payment_id is not null) then raise exception using errcode='P0001',message='Release requires full verified payment.'; end if;
  if o.kind='free' and not exists(select 1 from foreverlink_private.free_reservations where order_id=o.id and status in ('reserved','consumed')) then raise exception using errcode='P0001',message='Release requires an admitted free allowance reservation.'; end if;
  if o.source='custom' then
    if p_actor is null or not exists(select 1 from foreverlink_private.admin_users where user_id=p_actor and enabled) or t.status<>'APPROVED' or t.approval_recorded_at is null or t.design_started_at is null or t.cancellation_requested_at is not null or t.quote_accepted_version is distinct from t.quote_version or t.notification_channels is null then raise exception using errcode='P0001',message='Custom release requires admin authority, accepted scope, final approval and notification choice.'; end if;
  elsif not exists(select 1 from foreverlink_private.personalizations where order_id=o.id and locked_at is not null) then raise exception using errcode='P0001',message='Release requires locked personalization.';
  end if;
  select * into a from foreverlink_private.artifacts where order_id=o.id for update;
  if not found or nullif(btrim(p_version),'') is null or a.renderer_version is distinct from p_version or a.generated_at is null or a.generated_at>v_now or a.deleted_at is not null or a.output_bucket is distinct from 'foreverlink-artifacts' or a.output_path is null or a.output_path !~ ('^orders/'||o.id::text||'/artifact/[A-Za-z0-9_./-]+$') or a.output_path like '%..%' or not exists(select 1 from storage.objects where bucket_id=a.output_bucket and name=a.output_path and (metadata->>'size')::bigint>0) then raise exception using errcode='P0001',message='A real generated private artifact is required before release.'; end if;
  v_expiry:=case when o.kind='free' then v_now+interval '24 hours' else v_now+make_interval(months=>o.hosting_months) end;
  update foreverlink_private.artifacts set released_at=v_now,artifact_url=null where id=a.id;
  update foreverlink_private.orders set ready_at=coalesce(ready_at,v_now),released_at=v_now,expires_at=v_expiry,retention_until=v_expiry+case when kind='paid' then interval '7 days' else interval '0' end,final_artifact_url=null,final_artifact_version=p_version,fulfilment_status='released',status='READY' where id=o.id;
  if o.source='custom' then
    update foreverlink_private.custom_tickets set status='READY',released_at=v_now where id=t.id;
    insert into foreverlink_private.jobs(kind,order_id,dedupe_key,payload,status)
    select 'notification.custom_release',o.id,'custom-release:'||t.id||':'||ch,jsonb_build_object('ticket_id',t.id,'channel',ch),'pending' from jsonb_array_elements_text(t.notification_channels) ch where true on conflict(dedupe_key) do nothing;
  else
    insert into foreverlink_private.jobs(kind,order_id,dedupe_key,payload,status)
    select 'notification.gift_ready',o.id,'gift-ready:'||o.id||':'||ch,jsonb_build_object('channel',ch),'pending' from jsonb_object_keys(o.operational_delivery) ch where ch in ('email','whatsapp') and nullif(o.operational_delivery->>ch,'') is not null on conflict(dedupe_key) do nothing;
  end if;
  insert into foreverlink_private.admin_activity(actor_id,action,target_id,details) values(p_actor,'order.release',o.id::text,jsonb_build_object('renderer_version',p_version));
end $$;

create function foreverlink_private.lifecycle_guard() returns trigger language plpgsql set search_path='' as $$
begin
  if old.fulfilment_status<>'draft' and (new.product_id is distinct from old.product_id or new.source is distinct from old.source or new.kind is distinct from old.kind or new.product_title is distinct from old.product_title or new.template_key is distinct from old.template_key or new.template_version is distinct from old.template_version or new.amount_minor is distinct from old.amount_minor or new.currency is distinct from old.currency or new.hosting_months is distinct from old.hosting_months or new.hosting_hours is distinct from old.hosting_hours) then
    raise exception using errcode='P0001',message='Submitted order snapshots cannot change.';
  end if;
  if new.released_at is not null and (new.ready_at is null or new.ready_at>new.released_at or new.expires_at is null or new.expires_at is distinct from case when new.kind='free' then new.released_at+interval '24 hours' else new.released_at+make_interval(months=>new.hosting_months) end or new.retention_until is distinct from new.expires_at+case when new.kind='paid' then interval '7 days' else interval '0' end) then
    raise exception using errcode='P0001',message='Release and hosting timestamps must match the snapshotted entitlement.';
  end if;
  if old.released_at is not null and (new.released_at is distinct from old.released_at or new.expires_at is distinct from old.expires_at or new.retention_until is distinct from old.retention_until) then
    raise exception using errcode='P0001',message='Hosting changes require a separately verified renewal operation.';
  end if;
  if new.delivered_at is not null and (new.released_at is null or new.delivered_at<new.released_at) then raise exception using errcode='P0001',message='Delivery must follow release.'; end if;
  if old.content_cleanup_started_at is not null and (new.expires_at is distinct from old.expires_at or new.current_owner_id is distinct from old.current_owner_id or new.released_at is distinct from old.released_at) then
    raise exception using errcode='P0001',message='Content cleanup has started; hosting and ownership cannot change.';
  end if;
  if old.source='standard' and (new.personalization<>'{}'::jsonb or new.pin_hash is not null) then raise exception using errcode='P0001',message='Use the shared personalization record.'; end if;
  return new;
end $$;
create trigger production_order_lifecycle_guard before update on foreverlink_private.orders for each row execute function foreverlink_private.lifecycle_guard();

create or replace function foreverlink_private.order_projection(p foreverlink_private.orders, actor uuid, is_admin boolean default false, checkout_access boolean default false) returns jsonb
language sql stable set search_path='' as $$
select jsonb_build_object('id',p.id,'reference',p.reference,'product_id',p.product_id,'product_title',p.product_title,'source',p.source,'kind',p.kind,'status',p.status,'fulfilment_status',p.fulfilment_status,
 'amount_minor',case when is_admin or checkout_access or p.purchaser_id=actor then p.amount_minor else null end,'currency',case when is_admin or checkout_access or p.purchaser_id=actor then p.currency else null end,
 'created_at',p.created_at,'paid_at',p.paid_at,'submitted_at',p.submitted_at,'ready_at',p.ready_at,'released_at',p.released_at,'delivered_at',p.delivered_at,'expires_at',p.expires_at,'retention_until',p.retention_until,'content_deleted_at',p.content_deleted_at,
 'hosting_months',p.hosting_months,'hosting_hours',p.hosting_hours,'template_version',p.template_version,
 'hosting_active',p.released_at is not null and p.expires_at>now() and p.content_deleted_at is null and p.content_cleanup_started_at is null,
 'role',case when is_admin then 'admin' when p.purchaser_id=actor and p.current_owner_id=actor then 'purchaser_owner' when p.current_owner_id=actor then 'owner' when p.purchaser_id=actor then 'purchaser' when checkout_access then 'checkout' else 'history' end)
-- Final locations remain private; future recipient rendering uses an authenticated gateway.
|| case when (is_admin or p.current_owner_id=actor) and p.released_at is not null and p.expires_at>now() and p.content_deleted_at is null and p.content_cleanup_started_at is null and (p.source='custom' or p.delivered_at is not null)
then jsonb_build_object('artifact_available',p.final_artifact_version is not null) else '{}'::jsonb end
$$;
create or replace function foreverlink_private.ticket_projection(p foreverlink_private.custom_tickets, actor uuid, is_admin boolean default false) returns jsonb
language sql stable set search_path='' as $$
select jsonb_build_object('id',p.id,'reference',p.reference,'status',p.status,'created_at',p.created_at,'brief',p.brief,'scope',p.scope,'revision_terms',p.revision_terms,'amount_minor',p.amount_minor,'currency',p.currency,'order_id',p.order_id,
 'design_started_at',p.design_started_at,'approval_recorded_at',p.approval_recorded_at,'customer_approved_at',p.customer_approved_at,'released_at',p.released_at,'cancellation_requested_at',p.cancellation_requested_at,'refund_entitlement',p.refund_entitlement,
 'hosting_months',(select hosting_months from foreverlink_private.orders where id=p.order_id),'quote_version',p.quote_version,'quote_accepted_version',p.quote_accepted_version,'quote_accepted_at',p.quote_accepted_at,'notification_channels',p.notification_channels,'notification_delivery',p.notification_delivery)
$$;

create function public.fl_production(p_action text,p_actor uuid default null,p_payload jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
#variable_conflict use_column
declare
 o foreverlink_private.orders%rowtype; p foreverlink_private.products%rowtype; t foreverlink_private.custom_tickets%rowtype;
 f foreverlink_private.uploads%rowtype; j foreverlink_private.jobs%rowtype; tr foreverlink_private.order_transfer_codes%rowtype;
 pers foreverlink_private.personalizations%rowtype; s foreverlink_private.settings%rowtype;
 result jsonb; v jsonb; delivery jsonb; actor_verified boolean:=false; admin boolean:=false;
 v_now timestamptz:=clock_timestamp(); subject text; key text; action text:=p_action;
 v_id uuid; v_attempt uuid; v_channel text; v_destination text; v_code text; v_limit integer; v_count integer; v_date date; v_size bigint; v_type text; success boolean;
begin
 if p_payload is null or jsonb_typeof(p_payload)<>'object' or p_action is null then raise exception using errcode='P0001',message='Invalid request.'; end if;
 if p_actor is not null then
   select exists(select 1 from auth.users u where u.id=p_actor and u.email_confirmed_at is not null and u.email is not null and not coalesce(u.is_anonymous,false)) into actor_verified;
   if not actor_verified then raise exception using errcode='P0001',message='A verified account is required.'; end if;
   select exists(select 1 from foreverlink_private.admin_users where user_id=p_actor and enabled) into admin;
 end if;
 if p_action like 'admin.%' and p_action<>'admin.status' and not admin then raise exception using errcode='P0001',message='Administrator access is required.'; end if;
 -- No payment provider or arbitrary external renderer bypass is exposed in this phase.
 if p_action like 'payment.%' then raise exception using errcode='P0001',message='Payment integration is unavailable.'; end if;
 if p_action in ('catalog.list','reviews.list','reviews.featured','reviews.eligibility','reviews.mine','reviews.create','reviews.delete','profile.get','profile.update','admin.catalog.update','admin.reviews.list','admin.reviews.feature','admin.members.list','admin.members.lookup','admin.members.add','admin.activity.list','admin.status') then
   return public.fl_community(p_action,p_actor,p_payload);
 end if;
 if p_action like 'jobs.%' then
   if p_actor is not null then raise exception using errcode='P0001',message='Internal worker access required.'; end if;
 elsif p_action not in ('orders.draft','checkout.status','guest.claim','gift.access','personalizations.get','personalizations.update','personalizations.lock','uploads.prepare','uploads.inspect','uploads.complete','uploads.read','uploads.delete') and not actor_verified then
   raise exception using errcode='P0001',message='Sign in to continue.';
 end if;
 select * into s from foreverlink_private.settings where singleton;

 if p_action='orders.draft' then
   if not actor_verified then
     -- Only paid guest drafts: free admission requires a verified account.
     if coalesce(p_payload->>'_guest_hash','') !~ '^[a-f0-9]{64}$' then raise exception using errcode='P0001',message='A secure guest session is required.'; end if;
     subject:='guest:'||(p_payload->>'_guest_hash');
   else subject:='user:'||p_actor::text; end if;
   key:=p_payload->>'request_key';
   if key is null or char_length(key) not between 8 and 128 then raise exception using errcode='P0001',message='A valid request key is required.'; end if;
   perform pg_advisory_xact_lock(hashtextextended(subject||':'||key,0));
   select * into o from foreverlink_private.orders where request_subject=subject and request_key=key;
   if found then
     if o.product_id is distinct from p_payload->>'product_id' then raise exception using errcode='P0001',message='Request key already used for another product.'; end if;
     select * into pers from foreverlink_private.personalizations where order_id=o.id;
     return jsonb_build_object('order',foreverlink_private.order_projection(o,p_actor,false,true),'personalization',jsonb_build_object('data',pers.data,'schema_version',pers.schema_version,'locked_at',pers.locked_at));
   end if;
   select * into p from foreverlink_private.products where id=p_payload->>'product_id' and published for share;
   if not found then raise exception using errcode='P0001',message='Product is unavailable.'; end if;
   if not actor_verified and p.price_minor=0 then raise exception using errcode='P0001',message='Sign in to prepare a free gift.'; end if;
   if actor_verified then perform foreverlink_private.consume_creation_budget(p_actor,p_action,key); end if;
   delivery:=coalesce(p_payload->'delivery','{}'::jsonb);
   if jsonb_typeof(delivery)<>'object' or (delivery-array['email','whatsapp'])<>'{}'::jsonb then raise exception using errcode='P0001',message='Invalid delivery contacts.'; end if;
   if (nullif(delivery->>'email','') is not null and (char_length(delivery->>'email')>254 or delivery->>'email' !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$')) or (nullif(delivery->>'whatsapp','') is not null and delivery->>'whatsapp' !~ '^\+[1-9][0-9]{7,14}$') then raise exception using errcode='P0001',message='Enter valid delivery contacts.'; end if;
   insert into foreverlink_private.orders(product_id,product_title,template_key,template_version,kind,purchaser_id,current_owner_id,request_subject,request_key,guest_hash,amount_minor,currency,status,hosting_months,hosting_hours,original_delivery,operational_delivery)
   values(p.id,p.title,p.template_key,p.template_version,case when p.price_minor=0 then 'free' else 'paid' end,p_actor,p_actor,subject,key,case when not actor_verified then p_payload->>'_guest_hash' end,p.price_minor,'INR',case when p.price_minor>0 then 'PAYMENT_PENDING' else 'ACCEPTED' end,case when p.price_minor>0 then p.hosting_months end,case when p.price_minor=0 then 24 end,delivery,delivery) returning * into o;
   insert into foreverlink_private.personalizations(order_id,data) values(o.id,coalesce(p_payload->'personalization','{}'::jsonb)) returning * into pers;
   perform foreverlink_private.validate_personalization(o.id,pers.data,1,false);
   return jsonb_build_object('order',foreverlink_private.order_projection(o,p_actor,false,true),'personalization',jsonb_build_object('data',pers.data,'schema_version',pers.schema_version,'locked_at',pers.locked_at));

 elsif p_action in ('personalizations.get','personalizations.update','personalizations.lock','uploads.prepare','orders.cancel','orders.pin.update') then
   select * into o from foreverlink_private.orders where id=(p_payload->>'order_id')::uuid for update;
   if not found or not (coalesce(o.current_owner_id=p_actor,false) or (o.current_owner_id is null and o.guest_hash is not null and o.guest_hash=p_payload->>'_guest_hash')) then raise exception using errcode='P0001',message='Order not found or access denied.'; end if;
   if o.content_deleted_at is not null or o.content_cleanup_started_at is not null then raise exception using errcode='P0001',message='This gift content is no longer available.'; end if;
   select * into pers from foreverlink_private.personalizations where order_id=o.id for update;
   if p_action='personalizations.get' then
     return jsonb_build_object('personalization',jsonb_build_object('order_id',o.id,'data',pers.data,'schema_version',pers.schema_version,'locked_at',pers.locked_at,'submitted_at',pers.submitted_at,'has_pin',pers.pin_hash is not null),
       'uploads',coalesce((select jsonb_agg(jsonb_build_object('id',f.id,'filename',f.filename,'content_type',f.content_type,'size_bytes',f.size_bytes,'status',f.status) order by f.created_at) from foreverlink_private.uploads f where f.order_id=o.id and f.status in ('pending','ready')),'[]'::jsonb));
   elsif p_action='orders.pin.update' then
     if o.released_at is null or (o.retention_until is not null and o.retention_until<=v_now) then raise exception using errcode='P0001',message='PIN changes require a released gift within hosting or grace.'; end if;
     update foreverlink_private.personalizations set pin_hash=p_payload->>'_pin_hash',updated_at=v_now where order_id=o.id;
     update foreverlink_private.artifacts set access_epoch=access_epoch+1 where order_id=o.id;
     return jsonb_build_object('has_pin',nullif(p_payload->>'_pin_hash','') is not null);
   elsif p_action='orders.cancel' then
     if o.fulfilment_status not in ('draft','submitted') or o.paid_at is not null or o.released_at is not null or o.source<>'standard' then raise exception using errcode='P0001',message='Contact support to cancel this order.'; end if;
     update foreverlink_private.orders set status='CANCELLED',fulfilment_status='cancelled',retention_until=v_now where id=o.id;
     update foreverlink_private.free_reservations set status='released' where order_id=o.id and status='reserved';
     insert into foreverlink_private.jobs(kind,order_id,dedupe_key) values('content.delete',o.id,'delete:'||o.id) on conflict(dedupe_key) do nothing;
     return jsonb_build_object('cancelled',true);
   end if;
   if p_action='personalizations.lock' and pers.locked_at is not null then
     return jsonb_build_object('order',foreverlink_private.order_projection(o,p_actor),'personalization',jsonb_build_object('data',pers.data,'schema_version',pers.schema_version,'locked_at',pers.locked_at,'submitted_at',pers.submitted_at),'creation_available',false,'payments_available',false);
   end if;
   if pers.locked_at is not null or o.fulfilment_status<>'draft' then raise exception using errcode='P0001',message='Personalization is locked after submission.'; end if;
   if p_action='personalizations.update' then
     perform foreverlink_private.validate_personalization(o.id,p_payload->'data',(p_payload->>'schema_version')::integer,false);
     update foreverlink_private.personalizations set data=p_payload->'data',schema_version=(p_payload->>'schema_version')::integer,pin_hash=case when p_payload ? '_pin_hash' then p_payload->>'_pin_hash' else pin_hash end,updated_at=v_now where order_id=o.id returning * into pers;
     return jsonb_build_object('personalization',jsonb_build_object('data',pers.data,'schema_version',pers.schema_version,'locked_at',pers.locked_at,'submitted_at',pers.submitted_at,'has_pin',pers.pin_hash is not null));
   elsif p_action='personalizations.lock' then
     if not actor_verified then raise exception using errcode='P0001',message='Sign in and claim this draft before submitting personalization.'; end if;
     if nullif(o.operational_delivery->>'email','') is null and nullif(o.operational_delivery->>'whatsapp','') is null then raise exception using errcode='P0001',message='Add a buyer-controlled delivery contact before submitting.'; end if;
     perform foreverlink_private.validate_personalization(o.id,pers.data,pers.schema_version,true);
     if o.kind='free' then
       -- Reserve against India request date at accepted submission. No delivery is fabricated.
       v_date:=(v_now at time zone 'Asia/Kolkata')::date;
       perform pg_advisory_xact_lock(hashtextextended('free:'||p_actor::text||':'||v_date::text,0));
       v_limit:=case when s.busy_period then 2 else 3 end;
       select count(*) into v_count from foreverlink_private.free_reservations where subject_id=p_actor and request_date=v_date and status in ('reserved','consumed');
       if v_count>=v_limit then raise exception using errcode='P0001',message='Your India request-date free allowance is reserved or used.'; end if;
       insert into foreverlink_private.free_reservations(subject_id,request_date,order_id,admitted_limit) values(p_actor,v_date,o.id,v_limit);
     end if;
     update foreverlink_private.personalizations set locked_at=v_now,submitted_at=v_now,updated_at=v_now where order_id=o.id returning * into pers;
     update foreverlink_private.orders set fulfilment_status='submitted',submitted_at=v_now where id=o.id returning * into o;
     insert into foreverlink_private.jobs(kind,order_id,dedupe_key,status) values('artifact.fulfil',o.id,'fulfilment:'||o.id,'awaiting_implementation') on conflict(dedupe_key) do nothing;
     return jsonb_build_object('order',foreverlink_private.order_projection(o,p_actor),'personalization',jsonb_build_object('data',pers.data,'schema_version',pers.schema_version,'locked_at',pers.locked_at,'submitted_at',pers.submitted_at),'creation_available',false,'payments_available',false);
   elsif p_action='uploads.prepare' then
     v_type:=p_payload->>'content_type'; v_size:=(p_payload->>'size_bytes')::bigint;
     if v_type not in ('image/jpeg','image/png','image/webp','audio/mpeg','audio/mp4','video/mp4','application/pdf') or v_size is null or v_size<1 or v_size>(case when v_type='video/mp4' then 31457280 when v_type like 'audio/%' then 20971520 else 10485760 end) or char_length(coalesce(p_payload->>'filename','')) not between 1 and 160 then raise exception using errcode='P0001',message='Unsupported file type or size.'; end if;
     if (select count(*) from foreverlink_private.uploads where order_id=o.id and status in ('pending','ready','delete_pending'))>=20 or (select coalesce(sum(size_bytes),0) from foreverlink_private.uploads where order_id=o.id and status in ('pending','ready','delete_pending'))+v_size>125829120 then raise exception using errcode='P0001',message='This order has reached its upload allowance.'; end if;
     v_id:=gen_random_uuid();
     insert into foreverlink_private.uploads(id,order_id,uploaded_by,path,filename,content_type,size_bytes) values(v_id,o.id,p_actor,'orders/'||o.id||'/'||v_id,btrim(p_payload->>'filename'),v_type,v_size) returning * into f;
     return jsonb_build_object('upload',jsonb_build_object('id',f.id,'bucket',f.bucket,'path',f.path,'filename',f.filename,'content_type',f.content_type,'size_bytes',f.size_bytes));
   end if;

 elsif p_action in ('uploads.complete','uploads.inspect','uploads.read','uploads.delete') then
   select * into f from foreverlink_private.uploads where id=(p_payload->>'upload_id')::uuid;
   if not found then raise exception using errcode='P0001',message='Upload not found or access denied.'; end if;
   select * into o from foreverlink_private.orders where id=f.order_id for update;
   if not (coalesce(o.current_owner_id=p_actor,false) or (o.current_owner_id is null and o.guest_hash is not null and o.guest_hash=p_payload->>'_guest_hash')) or o.content_deleted_at is not null or o.content_cleanup_started_at is not null then raise exception using errcode='P0001',message='Upload not found or access denied.'; end if;
   select * into f from foreverlink_private.uploads where id=f.id for update;
   select * into pers from foreverlink_private.personalizations where order_id=o.id;
   if p_action='uploads.inspect' then
     if f.status not in ('pending','ready') or pers.locked_at is not null then raise exception using errcode='P0001',message='Upload is not available for verification.'; end if;
     return jsonb_build_object('upload',jsonb_build_object('id',f.id,'bucket',f.bucket,'path',f.path,'content_type',f.content_type,'size_bytes',f.size_bytes,'status',f.status));
   elsif p_action='uploads.read' then
     if f.status<>'ready' then raise exception using errcode='P0001',message='This upload is not available.'; end if;
     return jsonb_build_object('upload',jsonb_build_object('id',f.id,'bucket',f.bucket,'path',f.path));
   end if;
   if pers.locked_at is not null then raise exception using errcode='P0001',message='Files are locked after submission.'; end if;
   if p_action='uploads.complete' then
     if f.status='ready' then return jsonb_build_object('upload',jsonb_build_object('id',f.id,'status','ready')); end if;
     if f.status<>'pending' then raise exception using errcode='P0001',message='This upload cannot be completed.'; end if;
     select (metadata->>'size')::bigint,metadata->>'mimetype' into v_size,v_type from storage.objects where bucket_id=f.bucket and name=f.path;
     if not found or v_size is distinct from f.size_bytes or v_type is distinct from f.content_type then raise exception using errcode='P0001',message='Uploaded file does not match the permitted size and type.'; end if;
     update foreverlink_private.uploads set status='ready',verified_at=v_now where id=f.id;
     return jsonb_build_object('upload',jsonb_build_object('id',f.id,'status','ready'));
   else
     if f.status in ('delete_pending','deleted') then return jsonb_build_object('deleted',true); end if;
     update foreverlink_private.uploads set status='delete_pending' where id=f.id;
     insert into foreverlink_private.jobs(kind,order_id,dedupe_key,payload,available_at) values('upload.delete',o.id,'upload-delete:'||f.id,jsonb_build_object('upload_id',f.id),greatest(v_now,f.upload_expires_at)) on conflict(dedupe_key) do nothing;
     return jsonb_build_object('deleted',true);
   end if;

 elsif p_action='custom.cancel' then
   select * into t from foreverlink_private.custom_tickets where id=(p_payload->>'ticket_id')::uuid and customer_id=p_actor for update;
   if not found then raise exception using errcode='P0001',message='Custom request not found or access denied.'; end if;
   if t.order_id is not null then select * into o from foreverlink_private.orders where id=t.order_id for update; end if;
   if t.status='CANCELLED' then return jsonb_build_object('ticket',foreverlink_private.ticket_projection(t,p_actor)); end if;
   if t.design_started_at is not null or t.released_at is not null then raise exception using errcode='P0001',message='Contact support to discuss cancellation after design starts.'; end if;
   if char_length(btrim(coalesce(p_payload->>'reason',''))) not between 1 and 2000 then raise exception using errcode='P0001',message='Enter a cancellation reason.'; end if;
   if t.status in ('REQUESTED','PAYMENT_PENDING') and (t.order_id is null or o.paid_at is null) then
     update foreverlink_private.custom_tickets set status='CANCELLED',cancellation_requested_at=v_now,cancellation_reason=btrim(p_payload->>'reason'),cancellation_resolved_at=v_now where id=t.id returning * into t;
     if t.order_id is not null then update foreverlink_private.orders set status='CANCELLED',fulfilment_status='cancelled',retention_until=v_now where id=o.id; end if;
     return jsonb_build_object('ticket',foreverlink_private.ticket_projection(t,p_actor));
   end if;
   -- Paid pre-design cancellation preserves the recorded refund entitlement.
   return public.fl_backend(p_action,p_actor,p_payload);

 elsif p_action='guest.claim' then
   if not actor_verified then raise exception using errcode='P0001',message='Sign in to claim this order.'; end if;
   select * into o from foreverlink_private.orders where id=(p_payload->>'order_id')::uuid for update;
   if not found or o.purchaser_id is not null or o.current_owner_id is not null or o.guest_hash is null or o.guest_hash is distinct from p_payload->>'_guest_hash' then raise exception using errcode='P0001',message='Guest order not found or claim access denied.'; end if;
   update foreverlink_private.orders set purchaser_id=p_actor,current_owner_id=p_actor,guest_hash=null where id=o.id returning * into o;
   insert into foreverlink_private.order_ownership_events(order_id,new_owner_id,actor_id,reason) values(o.id,p_actor,p_actor,'guest_claim');
   return jsonb_build_object('order',foreverlink_private.order_projection(o,p_actor));

 elsif p_action in ('transfers.create','transfers.revoke','transfers.redeem') then
   if p_action='transfers.redeem' then
     -- Find without a lock, then acquire order -> code consistently with creation.
     select * into tr from foreverlink_private.order_transfer_codes where code_hash=p_payload->>'_code_hash';
     if not found then raise exception using errcode='P0001',message='Transfer code is invalid or unavailable.'; end if;
     select * into o from foreverlink_private.orders where id=tr.order_id for update;
     select * into tr from foreverlink_private.order_transfer_codes where id=tr.id for update;
     if tr.purpose<>'ownership_transfer' or tr.state<>'active' or tr.expires_at is null or tr.expires_at<=v_now or o.current_owner_id=p_actor then raise exception using errcode='P0001',message='Transfer code is invalid, expired or already used.'; end if;
   else
     select * into o from foreverlink_private.orders where id=(p_payload->>'order_id')::uuid for update;
     if not found or o.current_owner_id is distinct from p_actor then raise exception using errcode='P0001',message='Order not found or access denied.'; end if;
   end if;
   if o.kind<>'paid' or o.released_at is null or o.content_deleted_at is not null or o.content_cleanup_started_at is not null or o.retention_until is null or o.retention_until<=v_now then raise exception using errcode='P0001',message='Ownership transfer requires an available paid gift within hosting or grace.'; end if;
   if p_action='transfers.create' then
     v_code:=p_payload->>'_code_hash';
     if coalesce(v_code,'') !~ '^[a-f0-9]{64}$' then raise exception using errcode='P0001',message='A secure transfer capability is required.'; end if;
     update foreverlink_private.order_transfer_codes set state='revoked',revoked_at=v_now where order_id=o.id and state='active';
     insert into foreverlink_private.order_transfer_codes(order_id,code_hash,purpose,issued_at,expires_at) values(o.id,v_code,'ownership_transfer',v_now,v_now+interval '7 days') returning * into tr;
     return jsonb_build_object('transfer',jsonb_build_object('id',tr.id,'expires_at',tr.expires_at));
   elsif p_action='transfers.revoke' then
     update foreverlink_private.order_transfer_codes set state='revoked',revoked_at=v_now where order_id=o.id and state='active';
     return jsonb_build_object('revoked',true);
   else
     update foreverlink_private.order_transfer_codes set state='consumed',consumed_at=v_now where id=tr.id;
     insert into foreverlink_private.order_ownership_events(order_id,previous_owner_id,new_owner_id,actor_id,reason) values(o.id,o.current_owner_id,p_actor,p_actor,'transfer_capability');
     update foreverlink_private.orders set current_owner_id=p_actor where id=o.id returning * into o;
     update foreverlink_private.artifacts set access_epoch=access_epoch+1 where order_id=o.id;
     return jsonb_build_object('order',foreverlink_private.order_projection(o,p_actor));
   end if;

 elsif p_action='custom.create' then
   if p_payload->'accepted' is distinct from 'true'::jsonb or nullif(btrim(p_payload->>'terms_version'),'') is null or char_length(p_payload->>'terms_version')>100 then raise exception using errcode='P0001',message='Accept the custom terms first.'; end if;
   key:=p_payload->>'request_key';
   if char_length(coalesce(key,'')) not between 8 and 128 or char_length(coalesce(p_payload->>'brief',''))>10000 then raise exception using errcode='P0001',message='Enter a request key and brief within the supported limits.'; end if;
   perform foreverlink_private.consume_creation_budget(p_actor,p_action,key);
   insert into foreverlink_private.custom_tickets(customer_id,request_key,terms_version,brief) values(p_actor,key,btrim(p_payload->>'terms_version'),nullif(btrim(p_payload->>'brief'),'')) on conflict(customer_id,request_key) do nothing;
   select * into t from foreverlink_private.custom_tickets where customer_id=p_actor and request_key=key;
   if t.terms_version<>btrim(p_payload->>'terms_version') or t.brief is distinct from nullif(btrim(p_payload->>'brief'),'') then raise exception using errcode='P0001',message='This request key is already used for a different request.'; end if;
   return jsonb_build_object('ticket',foreverlink_private.ticket_projection(t,p_actor),'username',(select username from public.profiles where id=p_actor));

 elsif p_action in ('custom.accept_quote','custom.approve','admin.custom.quote','admin.custom.start','admin.custom.approve','admin.custom.attach','admin.custom.release','admin.custom.cancel') then
   select * into t from foreverlink_private.custom_tickets where id=(p_payload->>'ticket_id')::uuid for update;
   if not found or (p_action in ('custom.accept_quote','custom.approve') and t.customer_id is distinct from p_actor) or (p_action like 'admin.%' and not admin) then raise exception using errcode='P0001',message='Custom request not found or access denied.'; end if;
   if t.order_id is not null then select * into o from foreverlink_private.orders where id=t.order_id for update; end if;
   if p_action='admin.custom.quote' then
     if t.status not in ('REQUESTED','PAYMENT_PENDING') or t.design_started_at is not null or exists(select 1 from foreverlink_private.payments where order_id=t.order_id) then raise exception using errcode='P0001',message='This quote can no longer be changed.'; end if;
     if (p_payload->>'amount_minor')::bigint not between 1 and 1000000000 or p_payload->>'currency' is distinct from 'INR' or coalesce((p_payload->>'hosting_months')::int,6) not between 1 and 120 or char_length(btrim(coalesce(p_payload->>'scope',''))) not between 1 and 10000 or char_length(btrim(coalesce(p_payload->>'revision_terms',''))) not between 1 and 4000 then raise exception using errcode='P0001',message='Record scope, revision terms and a positive INR quote.'; end if;
     if t.order_id is null then
       insert into foreverlink_private.orders(source,product_title,template_key,kind,purchaser_id,current_owner_id,request_subject,request_key,amount_minor,currency,status,hosting_months)
       values('custom','Custom order '||t.reference,'custom','paid',t.customer_id,t.customer_id,'custom:'||t.id,'custom-quote-'||t.id,(p_payload->>'amount_minor')::bigint,'INR','PAYMENT_PENDING',coalesce((p_payload->>'hosting_months')::int,6)) returning * into o;
       insert into foreverlink_private.personalizations(order_id) values(o.id);
     else
       update foreverlink_private.orders set amount_minor=(p_payload->>'amount_minor')::bigint,hosting_months=coalesce((p_payload->>'hosting_months')::int,hosting_months) where id=o.id returning * into o;
     end if;
     update foreverlink_private.custom_tickets set scope=btrim(p_payload->>'scope'),revision_terms=btrim(p_payload->>'revision_terms'),amount_minor=o.amount_minor,currency='INR',order_id=o.id,status='PAYMENT_PENDING',quote_version=quote_version+1,quote_accepted_version=null,quote_accepted_at=null where id=t.id returning * into t;
   elsif p_action='custom.accept_quote' then
     if t.status<>'PAYMENT_PENDING' or t.quote_version<1 or (p_payload->>'quote_version')::integer is distinct from t.quote_version then raise exception using errcode='P0001',message='The quote changed; refresh and accept the current version.'; end if;
     update foreverlink_private.custom_tickets set quote_accepted_version=quote_version,quote_accepted_at=v_now where id=t.id returning * into t;
   elsif p_action='admin.custom.start' then
     if t.status<>'PAID' or t.quote_accepted_version is distinct from t.quote_version or t.cancellation_requested_at is not null or not exists(select 1 from foreverlink_private.payments where order_id=t.order_id and purpose='custom_initial' and status='captured' and amount_minor=o.amount_minor and currency=o.currency) then raise exception using errcode='P0001',message='Accepted scope and full verified payment are required before design starts.'; end if;
     update foreverlink_private.custom_tickets set status='IN_PROGRESS',design_started_at=v_now where id=t.id returning * into t;
     update foreverlink_private.orders set fulfilment_status='preparing',status='PREPARING' where id=o.id;
   elsif p_action in ('custom.approve','admin.custom.approve') then
     if t.status not in ('IN_PROGRESS','APPROVED') or t.cancellation_requested_at is not null or char_length(btrim(coalesce(p_payload->>'approval_note',''))) not between 1 and 2000 then raise exception using errcode='P0001',message='Only active design work can record final approval with a note.'; end if;
     update foreverlink_private.custom_tickets set status='APPROVED',approval_recorded_at=v_now,approval_recorded_by=p_actor,approval_note=btrim(p_payload->>'approval_note'),customer_approved_at=case when p_action='custom.approve' then v_now else customer_approved_at end,customer_approval_note=case when p_action='custom.approve' then btrim(p_payload->>'approval_note') else customer_approval_note end where id=t.id returning * into t;
   elsif p_action='admin.custom.attach' then
     raise exception using errcode='P0001',message='External artifacts cannot provide private hosting controls; integrate the private renderer first.';
   elsif p_action='admin.custom.release' then
     perform foreverlink_private.release_order(o.id,p_actor,(select renderer_version from foreverlink_private.artifacts where order_id=o.id));
     select * into t from foreverlink_private.custom_tickets where id=t.id;
   elsif p_action='admin.custom.cancel' then
     if o.paid_at is not null and t.cancellation_requested_at is null then raise exception using errcode='P0001',message='Record the paid customer cancellation before resolving it.'; end if;
     if t.released_at is not null or t.status='CANCELLED' or char_length(btrim(coalesce(p_payload->>'reason',''))) not between 1 and 2000 then raise exception using errcode='P0001',message='Cancellation requires an unreleased request and a reason.'; end if;
     update foreverlink_private.custom_tickets set status='CANCELLED',cancellation_reason=btrim(p_payload->>'reason'),cancellation_resolved_at=v_now where id=t.id returning * into t;
     if t.order_id is not null then update foreverlink_private.orders set status='CANCELLED',fulfilment_status='cancelled',retention_until=v_now where id=t.order_id; end if;
   end if;
   if admin then insert into foreverlink_private.admin_activity(actor_id,action,target_id) values(p_actor,p_action,t.id::text); end if;
   return jsonb_build_object('ticket',foreverlink_private.ticket_projection(t,p_actor,admin));

 elsif p_action='checkout.create' then
   raise exception using errcode='P0001',message='Use order preparation; payment and gift creation are unavailable.';
 elsif p_action='admin.orders.release' then
   raise exception using errcode='P0001',message='Real artifact creation and release are unavailable until the private renderer is integrated.';
 elsif p_action='gift.access' then
   -- Do not return external permanent URLs or private content before renderer exists.
   raise exception using errcode='P0001',message='Digital gift viewing is unavailable until the artifact renderer is integrated.';

 elsif p_action='jobs.schedule' then
   update foreverlink_private.jobs set status='failed',lease_until=null,lease_token=null,finished_at=v_now,last_error='Worker lease expired after final attempt.' where status='running' and lease_until<v_now and attempts>=max_attempts;
   -- Hosting access cutoff is calculated on every read, independent of this sweep.
   insert into foreverlink_private.jobs(kind,order_id,dedupe_key)
   select 'content.delete',o.id,'delete:'||o.id from foreverlink_private.orders o where o.content_deleted_at is null and o.retention_until<=v_now and (o.released_at is not null or o.fulfilment_status='cancelled')
   on conflict(dedupe_key) do nothing;
   -- Abandoned drafts retain private content for 30 days; pending signed uploads
   -- expire long before the worker performs their deletion.
   insert into foreverlink_private.jobs(kind,order_id,dedupe_key)
   select 'content.delete',o.id,'delete:'||o.id from foreverlink_private.orders o where o.content_deleted_at is null and o.fulfilment_status='draft' and o.created_at<v_now-interval '30 days'
   on conflict(dedupe_key) do nothing;
   insert into foreverlink_private.jobs(kind,order_id,dedupe_key,payload)
   select 'upload.delete',f.order_id,'upload-delete:'||f.id,jsonb_build_object('upload_id',f.id) from foreverlink_private.uploads f where f.status='pending' and f.created_at<v_now-interval '1 day'
   on conflict(dedupe_key) do nothing;
   return jsonb_build_object('scheduled',true);

 elsif p_action='jobs.claim' then
   v_limit:=greatest(1,least(coalesce((p_payload->>'limit')::integer,10),50));
   with candidates as (
     select id from foreverlink_private.jobs where ((status='pending' and available_at<=v_now) or (status='running' and lease_until<v_now)) and kind in ('content.delete','upload.delete','notification.custom_release','notification.gift_ready','notification.payment_confirmed') and attempts<max_attempts order by available_at,id for update skip locked limit v_limit
   ), claimed as (
     update foreverlink_private.jobs j set status='running',lease_until=v_now+interval '5 minutes',lease_token=gen_random_uuid(),attempts=attempts+1 from candidates c where j.id=c.id returning j.*
   ) select coalesce(jsonb_agg(jsonb_build_object('id',id,'kind',kind,'order_id',order_id,'payload',payload,'attempts',attempts,'lease_token',lease_token,'lease_until',lease_until)),'[]'::jsonb) into result from claimed;
   return jsonb_build_object('jobs',result);

 elsif p_action in ('jobs.prepare','jobs.dispatch','jobs.finish') then
   select * into j from foreverlink_private.jobs where id=(p_payload->>'job_id')::uuid for update;
   if not found or j.status<>'running' or j.lease_until is null or j.lease_token is null or j.lease_until<=v_now or j.lease_token is distinct from (p_payload->>'lease_token')::uuid then raise exception using errcode='P0001',message='Job lease is invalid or expired.'; end if;
   if j.kind not in ('content.delete','upload.delete','notification.custom_release','notification.gift_ready','notification.payment_confirmed') then raise exception using errcode='P0001',message='Job kind is not implemented.'; end if;
   select * into o from foreverlink_private.orders where id=j.order_id for update;
   if p_action='jobs.dispatch' then
     if j.kind not like 'notification.%' or not exists(select 1 from foreverlink_private.delivery_attempts where job_id=j.id and attempt_number=j.attempts and status='prepared') or exists(select 1 from foreverlink_private.delivery_attempts where job_id=j.id and status in ('accepted','sending','uncertain')) then raise exception using errcode='P0001',message='Notification dispatch requires reconciliation or a prepared attempt.'; end if;
     if j.kind in ('notification.custom_release','notification.gift_ready') and (o.released_at is null or o.expires_at<=v_now or o.content_deleted_at is not null or o.content_cleanup_started_at is not null) then raise exception using errcode='P0001',message='This released gift is unavailable for notification.'; end if;
     update foreverlink_private.delivery_attempts set status='sending' where job_id=j.id and attempt_number=j.attempts and status='prepared';
     return jsonb_build_object('dispatch_authorized',true);
   end if;
   if p_action='jobs.prepare' then
     if j.kind='content.delete' then
       if o.content_deleted_at is not null then return jsonb_build_object('already_deleted',true,'paths','[]'::jsonb); end if;
       if not ((o.retention_until<=v_now and (o.released_at is not null or o.fulfilment_status='cancelled')) or (o.fulfilment_status='draft' and o.created_at<v_now-interval '30 days')) then raise exception using errcode='P0001',message='Content retention changed; deletion is no longer due.'; end if;
       if exists(select 1 from foreverlink_private.uploads where order_id=o.id and status<>'deleted' and upload_expires_at>v_now) then raise exception using errcode='P0001',message='A live upload capability must expire before cleanup.'; end if;
       -- Irreversible cleanup fence. Renewal/transfer locks on this order cannot
       -- commit after this point, even if Storage deletion needs a later retry.
       update foreverlink_private.orders set content_cleanup_started_at=coalesce(content_cleanup_started_at,v_now) where id=o.id;
       return jsonb_build_object('paths',coalesce((select jsonb_agg(jsonb_build_object('bucket',bucket,'path',path)) from (
         select bucket,path from foreverlink_private.uploads where order_id=o.id and status<>'deleted'
         union select bucket_id,name from storage.objects where bucket_id='foreverlink-artifacts' and name like 'orders/'||o.id::text||'/%'
       ) files),'[]'::jsonb));
     elsif j.kind='upload.delete' then
       select * into f from foreverlink_private.uploads where id=(j.payload->>'upload_id')::uuid and order_id=o.id for update;
       if not found or f.status='deleted' then return jsonb_build_object('already_deleted',true,'paths','[]'::jsonb); end if;
       if f.upload_expires_at>v_now then raise exception using errcode='P0001',message='The upload capability has not expired yet.'; end if;
       if f.status not in ('pending','delete_pending') then raise exception using errcode='P0001',message='The upload is still in use.'; end if;
       update foreverlink_private.uploads set status='delete_pending' where id=f.id;
       return jsonb_build_object('paths',jsonb_build_array(jsonb_build_object('bucket',f.bucket,'path',f.path)));
     elsif j.kind like 'notification.%' then
       if o.content_deleted_at is not null then raise exception using errcode='P0001',message='Notification order content is unavailable.'; end if;
       v_channel:=j.payload->>'channel';
       if v_channel is null or v_channel not in ('email','whatsapp') then raise exception using errcode='P0001',message='Notification has no supported channel.'; end if;
       if j.kind='notification.custom_release' then
         select * into t from foreverlink_private.custom_tickets where order_id=o.id;
         if t.released_at is null or not (t.notification_channels ? (j.payload->>'channel')) then raise exception using errcode='P0001',message='Custom release notification is not authorized.'; end if;
         delivery:=t.notification_delivery;
       else delivery:=o.operational_delivery; end if;
       if j.kind in ('notification.custom_release','notification.gift_ready') and (o.released_at is null or o.expires_at<=v_now) then raise exception using errcode='P0001',message='Gift ready notification requires an actively released gift.'; end if;
       if j.kind='notification.payment_confirmed' and (o.paid_at is null or not exists(select 1 from foreverlink_private.payments where order_id=o.id and status='captured')) then raise exception using errcode='P0001',message='A payment confirmation requires verified payment.'; end if;
       v_destination:=delivery->>v_channel;
       if nullif(btrim(v_destination),'') is null or (v_channel='email' and v_destination !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$') or (v_channel='whatsapp' and v_destination !~ '^\+[1-9][0-9]{7,14}$') then raise exception using errcode='P0001',message='Notification destination is unavailable.'; end if;
       -- An attempt snapshots destination before network I/O. A stable provider
       -- idempotency key prevents a worker retry from generating another send.
       insert into foreverlink_private.delivery_attempts(order_id,channel,purpose,status,destination_snapshot,job_id,attempt_number)
       values(o.id,v_channel,j.kind,'prepared',jsonb_build_object('destination',v_destination),j.id,j.attempts) on conflict(job_id,attempt_number) where job_id is not null do nothing;
       select id,destination_snapshot->>'destination' into v_attempt,v_destination from foreverlink_private.delivery_attempts where job_id=j.id and attempt_number=j.attempts;
       return jsonb_build_object('delivery_attempt_id',v_attempt,'idempotency_key','fl-job-'||j.id,'delivery',jsonb_build_object('channel',v_channel,'destination',v_destination,'order_reference',o.reference,'purpose',j.kind));
     end if;
     raise exception using errcode='P0001',message='Job kind is not implemented.';
   end if;
   if jsonb_typeof(p_payload->'success') is distinct from 'boolean' then raise exception using errcode='P0001',message='A job outcome is required.'; end if;
   success:=(p_payload->>'success')::boolean;
   if success and j.kind='content.delete' then
     if o.content_deleted_at is null and o.content_cleanup_started_at is null then raise exception using errcode='P0001',message='Cleanup was not prepared.'; end if;
     -- API must have successfully deleted every referenced Storage object first.
     if exists(select 1 from storage.objects so join foreverlink_private.uploads f on f.bucket=so.bucket_id and f.path=so.name where f.order_id=o.id) or exists(select 1 from storage.objects where bucket_id='foreverlink-artifacts' and name like 'orders/'||o.id::text||'/%') then raise exception using errcode='P0001',message='Storage content still exists; retry deletion before completion.'; end if;
     update foreverlink_private.personalizations set data='{}',pin_hash=null,updated_at=v_now where order_id=o.id;
     update foreverlink_private.uploads set status='deleted',deleted_at=coalesce(deleted_at,v_now) where order_id=o.id;
     update foreverlink_private.artifacts set private_payload=null,media_manifest=null,artifact_url=null,share_token_hash=null,output_path=null,deleted_at=coalesce(deleted_at,v_now),access_epoch=access_epoch+1 where order_id=o.id;
     update foreverlink_private.orders set final_artifact_url=null,final_artifact_version=null,original_delivery='{}',operational_delivery='{}',content_deleted_at=coalesce(content_deleted_at,v_now) where id=o.id;
     update foreverlink_private.order_transfer_codes set state='revoked',revoked_at=v_now where order_id=o.id and state='active';
     update foreverlink_private.free_reservations set status='released' where order_id=o.id and status='reserved';
   elsif success and j.kind='upload.delete' then
     select * into f from foreverlink_private.uploads where id=(j.payload->>'upload_id')::uuid for update;
     if exists(select 1 from storage.objects where bucket_id=f.bucket and name=f.path) then raise exception using errcode='P0001',message='Storage upload still exists.'; end if;
     update foreverlink_private.uploads set status='deleted',deleted_at=v_now where id=f.id;
   elsif j.kind like 'notification.%' then
     if success and (nullif(btrim(p_payload->>'provider_reference'),'') is null or nullif(p_payload->>'accepted_at','') is null) then raise exception using errcode='P0001',message='Provider acceptance evidence is required.'; end if;
     if success and ((p_payload->>'accepted_at')::timestamptz>v_now+interval '1 minute' or (p_payload->>'accepted_at')::timestamptz<j.created_at or not exists(select 1 from foreverlink_private.delivery_attempts where job_id=j.id and attempt_number=j.attempts and status='sending')) then raise exception using errcode='P0001',message='An authorized dispatch and valid acceptance time are required.'; end if;
     update foreverlink_private.delivery_attempts set status=case when success then 'accepted' when coalesce((p_payload->>'_uncertain')::boolean,false) then 'uncertain' else 'failed' end,provider_reference=case when success then p_payload->>'provider_reference' end,accepted_at=case when success then (p_payload->>'accepted_at')::timestamptz end where job_id=j.id and attempt_number=j.attempts and status in ('prepared','sending');
     if success and j.kind='notification.gift_ready' then
       if o.released_at is null or o.expires_at<=v_now or o.content_deleted_at is not null then raise exception using errcode='P0001',message='Gift is no longer available for delivery.'; end if;
       update foreverlink_private.orders set delivered_at=coalesce(delivered_at,(p_payload->>'accepted_at')::timestamptz),fulfilment_status='delivered' where id=o.id;
       update foreverlink_private.free_reservations set status='consumed',consumed_at=coalesce(consumed_at,(p_payload->>'accepted_at')::timestamptz) where order_id=o.id and status='reserved';
     end if;
   end if;
   update foreverlink_private.jobs set status=case when success then 'succeeded' when coalesce((p_payload->>'_uncertain')::boolean,false) or attempts>=max_attempts then 'failed' else 'pending' end,
     available_at=case when success then available_at else v_now+least(interval '24 hours',interval '1 minute'*power(2,attempts)) end,
     lease_until=null,lease_token=null,finished_at=case when success or coalesce((p_payload->>'_uncertain')::boolean,false) or attempts>=max_attempts then v_now end,last_error=case when success then null else left(coalesce(p_payload->>'error','Worker operation failed.'),500) end where id=j.id;
   return jsonb_build_object('job',jsonb_build_object('id',j.id,'success',success));

 elsif p_action='admin.jobs.retry' then
   select * into j from foreverlink_private.jobs where id=(p_payload->>'job_id')::uuid for update;
   if not found or j.kind not in ('content.delete','upload.delete','notification.custom_release','notification.gift_ready','notification.payment_confirmed') or j.status<>'failed' then raise exception using errcode='P0001',message='This job cannot be retried.'; end if;
   if exists(select 1 from foreverlink_private.delivery_attempts where job_id=j.id and status in ('accepted','sending','uncertain')) then raise exception using errcode='P0001',message='An accepted or ambiguous notification requires provider reconciliation before retry.'; end if;
   update foreverlink_private.jobs set status='pending',max_attempts=greatest(max_attempts,attempts)+6,available_at=v_now,last_error=null,finished_at=null where id=j.id;
   insert into foreverlink_private.admin_activity(actor_id,action,target_id) values(p_actor,p_action,j.id::text);
   return jsonb_build_object('queued',true);

 elsif p_action='support.list' then
   return jsonb_build_object('requests',coalesce((select jsonb_agg(jsonb_build_object('id',id,'reference',reference,'subject',subject,'message',message,'status',status,'order_reference',order_reference,'created_at',created_at) order by created_at desc) from foreverlink_private.support_requests where customer_id=p_actor),'[]'::jsonb));
 end if;
 -- Existing read/support/custom-notification/cancellation contracts reuse the
 -- same private boundary and updated explicit projections.
 return public.fl_backend(p_action,p_actor,p_payload);
exception
 when invalid_text_representation or numeric_value_out_of_range or invalid_parameter_value or null_value_not_allowed then raise exception using errcode='P0001',message='Invalid request values.';
 when check_violation or not_null_violation then raise exception using errcode='P0001',message='Request violates the supported business constraints.';
 when unique_violation then raise exception using errcode='P0001',message='Request conflicts with an existing record.';
end $$;

revoke all on function foreverlink_private.validate_personalization(uuid,jsonb,integer,boolean) from public,anon,authenticated,service_role;
revoke all on function foreverlink_private.release_order(uuid,uuid,text) from public,anon,authenticated,service_role;
revoke all on function foreverlink_private.lifecycle_guard() from public,anon,authenticated,service_role;
revoke all on function public.fl_production(text,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.fl_production(text,uuid,jsonb) to service_role;
-- SQL-only scheduling has no embedded credentials. Root installs a recurring
-- pg_cron invocation plus the authenticated Edge worker trigger separately.
