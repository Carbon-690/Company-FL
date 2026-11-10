-- Additive essentials foundation. Existing Auth users/profiles/helpers are untouched.
-- Browser clients use foreverlink-api; only its service role can execute fl_backend.
create table foreverlink_private.admin_users (
  user_id uuid primary key references auth.users(id) on delete restrict,
  singleton boolean not null default true unique check (singleton),
  enabled boolean not null default true,
  created_at timestamptz not null default now()
);
comment on table foreverlink_private.admin_users is 'Intentionally empty. Bootstrap only an explicitly identified verified owner Auth ID.';

create table foreverlink_private.settings (
  singleton boolean primary key default true check (singleton),
  busy_period boolean not null default false,
  registered_free_enabled boolean not null default false,
  extension_6_price_minor bigint check (extension_6_price_minor > 0),
  extension_12_price_minor bigint check (extension_12_price_minor > 0),
  extension_currency text check (extension_currency ~ '^[A-Z]{3}$')
);
insert into foreverlink_private.settings(singleton) values (true);

create table foreverlink_private.products (
  id text primary key,
  slug text not null unique,
  title text not null check (char_length(title) between 1 and 160),
  kind text not null check (kind in ('paid','free')),
  price_minor bigint,
  currency text,
  published boolean not null default true,
  template_key text not null,
  position integer not null default 0,
  updated_at timestamptz not null default now(),
  check ((kind='paid' and price_minor is not null and currency is not null and price_minor > 0 and price_minor <= 1000000000 and currency ~ '^[A-Z]{3}$')
    or (kind='free' and price_minor is null and currency is null))
);
insert into foreverlink_private.products(id,slug,title,kind,price_minor,currency,template_key,position) values
('xxx1','valentine-edition','Valentine Edition','paid',6900,'INR','valentine-edition',2),
('xxx2','melody-secret','Melody Secret','paid',6900,'INR','melody-secret',1),
('xxx3','hold-me-close','Hold Me Close','free',null,null,'hold-me-close',4),
('xxx4','warm-of-kiss','Warm of Kiss','free',null,null,'warm-of-kiss',3),
('xxx5','promises-i-made','Promises I made','free',null,null,'promises-i-made',5);

create table foreverlink_private.orders (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique default ('FL-' || upper(replace(gen_random_uuid()::text,'-',''))),
  source text not null default 'standard' check (source in ('standard','custom')),
  product_id text references foreverlink_private.products(id) on delete restrict,
  product_title text not null,
  template_key text,
  kind text not null check (kind in ('paid','free')),
  purchaser_id uuid references auth.users(id) on delete set null,
  current_owner_id uuid references auth.users(id) on delete set null,
  request_subject text not null,
  request_key text not null check (char_length(request_key) between 8 and 128),
  guest_hash text check (guest_hash ~ '^[a-f0-9]{64}$'),
  amount_minor bigint,
  currency text,
  status text not null check (status in ('PAYMENT_PENDING','ACCEPTED','PAID','PREPARING','READY','CANCELLATION_PENDING','CANCELLED')),
  personalization jsonb not null default '{}',
  pin_hash text,
  original_delivery jsonb not null default '{}',
  operational_delivery jsonb not null default '{}',
  created_at timestamptz not null default now(),
  paid_at timestamptz,
  ready_at timestamptz,
  delivered_at timestamptz,
  expires_at timestamptz,
  content_deleted_at timestamptz,
  unique(request_subject,request_key),
  check ((kind='paid' and amount_minor is not null and currency is not null and amount_minor > 0 and currency ~ '^[A-Z]{3}$') or (kind='free' and amount_minor is null and currency is null)),
  check (delivered_at is null or ready_at is not null),
  check (expires_at is null or ready_at is not null)
);
create index fl_orders_purchaser on foreverlink_private.orders(purchaser_id,created_at desc);
create index fl_orders_owner on foreverlink_private.orders(current_owner_id,created_at desc);

create table foreverlink_private.artifacts (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references foreverlink_private.orders(id) on delete cascade,
  template_key text,
  artifact_url text,
  share_token_hash text unique check (share_token_hash ~ '^[a-f0-9]{64}$'),
  access_epoch bigint not null default 1 check (access_epoch > 0),
  private_payload jsonb,
  media_manifest jsonb,
  released_at timestamptz,
  deleted_at timestamptz,
  created_at timestamptz not null default now()
);
comment on table foreverlink_private.artifacts is 'Foundation only: no recipient rendering/media/token API or standard fulfilment is implemented.';

create table foreverlink_private.custom_tickets (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique default ('FL-C-' || upper(replace(gen_random_uuid()::text,'-',''))),
  customer_id uuid references auth.users(id) on delete set null,
  request_key text not null check (char_length(request_key) between 8 and 128),
  terms_version text not null check (char_length(terms_version) between 1 and 100),
  terms_accepted_at timestamptz not null default now(),
  status text not null default 'REQUESTED' check (status in ('REQUESTED','PAYMENT_PENDING','PAID','IN_PROGRESS','APPROVED','READY','CANCELLATION_PENDING','CANCELLED')),
  scope text,
  revision_terms text,
  amount_minor bigint check (amount_minor > 0 and amount_minor <= 1000000000),
  currency text check (currency ~ '^[A-Z]{3}$'),
  order_id uuid unique references foreverlink_private.orders(id) on delete restrict,
  design_started_at timestamptz,
  approval_recorded_at timestamptz,
  approval_note text,
  approval_recorded_by uuid references auth.users(id) on delete set null,
  released_at timestamptz,
  notification_channels jsonb check (notification_channels is null or jsonb_typeof(notification_channels)='array'),
  notification_delivery jsonb not null default '{}',
  original_notification_delivery jsonb,
  cancellation_requested_at timestamptz,
  status_at_request text,
  cancellation_reason text,
  refund_entitlement text check (refund_entitlement in ('FULL','CASE_BY_CASE')),
  created_at timestamptz not null default now(),
  unique(customer_id,request_key)
);
create index fl_custom_customer on foreverlink_private.custom_tickets(customer_id,created_at desc);

create table foreverlink_private.payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references foreverlink_private.orders(id) on delete restrict,
  payer_id uuid references auth.users(id) on delete set null,
  purpose text not null check (purpose in ('purchase','custom_initial','custom_extra','extension')),
  amount_minor bigint not null check (amount_minor > 0 and amount_minor <= 1000000000),
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  status text not null default 'created' check (status in ('created','authorized','failed','captured')),
  provider_order_id text unique,
  provider_payment_id text unique,
  created_at timestamptz not null default now(),
  paid_at timestamptz,
  receipt_reference text
);
create unique index fl_one_initial_payment on foreverlink_private.payments(order_id,purpose) where purpose in ('purchase','custom_initial');
create index fl_payments_payer on foreverlink_private.payments(payer_id,created_at desc);
comment on table foreverlink_private.payments is 'Financial facts never cascade with Auth/content deletion. Extra/extension mutation APIs remain deferred.';

create table foreverlink_private.refunds (
  id uuid primary key default gen_random_uuid(),
  payment_id uuid not null references foreverlink_private.payments(id) on delete restrict,
  ticket_id uuid references foreverlink_private.custom_tickets(id) on delete restrict,
  amount_minor bigint not null check (amount_minor > 0),
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  status text not null default 'requested' check (status in ('requested','submitted','pending','processed','failed')),
  provider_refund_id text unique,
  requested_at timestamptz not null default now(),
  confirmed_at timestamptz,
  unique(ticket_id,payment_id)
);
comment on table foreverlink_private.refunds is 'A requested entitlement is not an initiated refund. No refund-submission API is enabled in essentials.';

create table foreverlink_private.provider_events (
  provider_event_id text primary key,
  event_type text not null,
  payment_id uuid not null references foreverlink_private.payments(id) on delete restrict,
  facts jsonb not null,
  received_at timestamptz not null default now()
);

create table foreverlink_private.jobs (
  id uuid primary key default gen_random_uuid(),
  kind text not null,
  order_id uuid references foreverlink_private.orders(id) on delete set null,
  dedupe_key text not null unique,
  payload jsonb not null default '{}',
  status text not null default 'pending' check (status in ('pending','running','succeeded','failed','awaiting_configuration','awaiting_implementation')),
  available_at timestamptz not null default now(),
  lease_until timestamptz,
  attempts integer not null default 0,
  last_error text,
  created_at timestamptz not null default now(),
  finished_at timestamptz
);
create index fl_jobs_pending on foreverlink_private.jobs(status,available_at);

create table foreverlink_private.delivery_attempts (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references foreverlink_private.orders(id) on delete cascade,
  channel text not null check (channel in ('email','whatsapp')),
  purpose text not null,
  status text not null,
  provider_reference text,
  destination_snapshot jsonb,
  accepted_at timestamptz,
  created_at timestamptz not null default now()
);

create table foreverlink_private.free_reservations (
  id uuid primary key default gen_random_uuid(),
  subject_id uuid references auth.users(id) on delete set null,
  request_date date not null,
  order_id uuid unique references foreverlink_private.orders(id) on delete set null,
  status text not null default 'reserved' check (status in ('reserved','consumed','released')),
  admitted_limit integer not null check (admitted_limit in (2,3)),
  created_at timestamptz not null default now(),
  consumed_at timestamptz
);
create index fl_free_allowance_date on foreverlink_private.free_reservations(subject_id,request_date,status);

create table foreverlink_private.order_transfer_codes (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references foreverlink_private.orders(id) on delete restrict,
  code_hash text not null unique check (code_hash ~ '^[a-f0-9]{64}$'),
  purpose text not null check (purpose in ('initial_guest','ownership_transfer')),
  state text not null default 'active' check (state in ('active','consumed','revoked')),
  issued_at timestamptz not null default now(),
  expires_at timestamptz,
  consumed_at timestamptz,
  revoked_at timestamptz,
  check ((purpose='initial_guest' and expires_at is null) or (purpose='ownership_transfer' and expires_at=issued_at+interval '7 days'))
);
create unique index fl_one_active_transfer_code on foreverlink_private.order_transfer_codes(order_id) where state='active';
comment on table foreverlink_private.order_transfer_codes is 'Reserved hash-only foundation. No generation/display/redemption API until secret/display decision is resolved.';
create table foreverlink_private.order_ownership_events (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references foreverlink_private.orders(id) on delete restrict,
  previous_owner_id uuid references auth.users(id) on delete set null,
  new_owner_id uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table foreverlink_private.support_requests (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique default ('FL-S-' || upper(replace(gen_random_uuid()::text,'-',''))),
  customer_id uuid references auth.users(id) on delete set null,
  request_subject text not null,
  request_key text not null check (char_length(request_key) between 8 and 128),
  subject text not null check (char_length(subject) between 1 and 160),
  message text not null check (char_length(message) between 1 and 10000),
  email text,
  order_reference text,
  status text not null default 'open' check (status in ('open','in_progress','resolved','closed')),
  created_at timestamptz not null default now(),
  unique(request_subject,request_key)
);
create table foreverlink_private.admin_activity (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references auth.users(id) on delete set null,
  action text not null,
  target_id text not null,
  details jsonb not null default '{}',
  created_at timestamptz not null default now()
);

create table foreverlink_private.creation_requests (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references auth.users(id) on delete set null,
  action text not null,
  request_key text not null,
  created_at timestamptz not null default now(),
  unique(actor_id,action,request_key)
);
create index fl_creation_budget on foreverlink_private.creation_requests(actor_id,created_at);

-- Explicitly enumerate new tables: do not change the existing profile helper grants.
do $$ declare n text; begin
  foreach n in array array['admin_users','settings','products','orders','artifacts','custom_tickets','payments','refunds','provider_events','jobs','delivery_attempts','free_reservations','order_transfer_codes','order_ownership_events','support_requests','admin_activity','creation_requests'] loop
    execute format('alter table foreverlink_private.%I enable row level security',n);
    execute format('revoke all on table foreverlink_private.%I from public, anon, authenticated, service_role',n);
  end loop;
end $$;

-- Helpers deliberately build explicit allowlisted projections instead of row_to_json.
create function foreverlink_private.product_projection(p foreverlink_private.products) returns jsonb
language sql stable set search_path='' as $$
  select jsonb_build_object('id',p.id,'slug',p.slug,'title',p.title,'kind',p.kind,'price_minor',p.price_minor,'currency',p.currency,'published',p.published,'template_key',p.template_key)
$$;
create function foreverlink_private.payment_projection(p foreverlink_private.payments) returns jsonb
language sql stable set search_path='' as $$
  select jsonb_build_object('id',p.id,'order_id',p.order_id,'amount_minor',p.amount_minor,'currency',p.currency,'status',p.status,'purpose',p.purpose,'created_at',p.created_at,'paid_at',p.paid_at,'receipt_reference',p.receipt_reference)
    || case when p.provider_order_id is null then '{}'::jsonb else jsonb_build_object('provider_order_id',p.provider_order_id) end
$$;
create function foreverlink_private.order_projection(p foreverlink_private.orders, actor uuid, is_admin boolean default false, checkout_access boolean default false) returns jsonb
language sql stable set search_path='' as $$
  select jsonb_build_object('id',p.id,'reference',p.reference,'product_id',p.product_id,'product_title',p.product_title,'kind',p.kind,'status',p.status,
    'amount_minor',case when is_admin or checkout_access or p.purchaser_id=actor then p.amount_minor else null end,
    'currency',case when is_admin or checkout_access or p.purchaser_id=actor then p.currency else null end,
    'created_at',p.created_at,'paid_at',p.paid_at,'ready_at',p.ready_at,'delivered_at',p.delivered_at,'expires_at',p.expires_at,
    'role',case when is_admin then 'admin' when p.purchaser_id=actor and p.current_owner_id=actor then 'purchaser_owner' when p.current_owner_id=actor then 'owner' when p.purchaser_id=actor then 'purchaser' when checkout_access then 'checkout' else 'history' end)
    || case when (p.current_owner_id=actor or is_admin) and p.content_deleted_at is null and p.ready_at is not null and p.expires_at>now()
      and (p.source='custom' or p.delivered_at is not null)
      then coalesce((select jsonb_build_object('artifact_url',a.artifact_url) from foreverlink_private.artifacts a where a.order_id=p.id and a.released_at is not null and a.deleted_at is null and a.artifact_url is not null),'{}'::jsonb)
      else '{}'::jsonb end
$$;
create function foreverlink_private.ticket_projection(p foreverlink_private.custom_tickets, actor uuid, is_admin boolean default false) returns jsonb
language sql stable set search_path='' as $$
  select jsonb_build_object('id',p.id,'reference',p.reference,'status',p.status,'created_at',p.created_at,'scope',p.scope,'revision_terms',p.revision_terms,
    'amount_minor',p.amount_minor,'currency',p.currency,'order_id',p.order_id,'design_started_at',p.design_started_at,'approval_recorded_at',p.approval_recorded_at,
    'released_at',p.released_at,'cancellation_requested_at',p.cancellation_requested_at,'refund_entitlement',p.refund_entitlement,
    'notification_channels',p.notification_channels,'notification_delivery',p.notification_delivery)
    || case when p.released_at is not null then coalesce((select jsonb_build_object('artifact_url',s.value->'artifact_url') from foreverlink_private.orders o cross join lateral (select foreverlink_private.order_projection(o,actor,is_admin) as value) s where o.id=p.order_id and s.value ? 'artifact_url'),'{}'::jsonb) else '{}'::jsonb end
$$;

-- Operational abuse guard; replaying the same creation command costs no slot.
create function foreverlink_private.consume_creation_budget(actor uuid, action_name text, request_id text) returns void
language plpgsql set search_path='' as $$
begin
  perform pg_advisory_xact_lock(hashtextextended('creation-budget:'||actor::text,0));
  if exists(select 1 from foreverlink_private.creation_requests where actor_id=actor and action=action_name and request_key=request_id) then return; end if;
  if (select count(*) from foreverlink_private.creation_requests where actor_id=actor and created_at>now()-interval '1 hour')>=30 then
    raise exception using errcode='P0001',message='Too many new requests. Please try again later.';
  end if;
  insert into foreverlink_private.creation_requests(actor_id,action,request_key) values(actor,action_name,request_id);
end;
$$;

create function public.fl_backend(p_action text,p_actor uuid default null,p_payload jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  v_product foreverlink_private.products%rowtype;
  v_order foreverlink_private.orders%rowtype;
  v_payment foreverlink_private.payments%rowtype;
  v_ticket foreverlink_private.custom_tickets%rowtype;
  v_refund foreverlink_private.refunds%rowtype;
  v_job foreverlink_private.jobs%rowtype;
  v_settings foreverlink_private.settings%rowtype;
  v_support foreverlink_private.support_requests%rowtype;
  v_actor_verified boolean := false;
  v_admin boolean := false;
  v_subject text;
  v_key text;
  v_delivery jsonb;
  v_personalization jsonb;
  v_channels jsonb;
  v_facts jsonb;
  v_existing_facts jsonb;
  v_result jsonb;
  v_id uuid;
  v_limit integer;
  v_count integer;
  v_date date;
  v_amount bigint;
  v_currency text;
  v_status text;
  v_event_id text;
  v_provider_order text;
  v_provider_payment text;
  v_url text;
  v_purpose text;
  v_now timestamptz := now();
begin
  if p_payload is null or jsonb_typeof(p_payload)<>'object' or p_action is null then raise exception using errcode='P0001',message='Invalid request.'; end if;
  if p_actor is not null then
    select exists(select 1 from auth.users u where u.id=p_actor and u.email is not null and u.email_confirmed_at is not null and not coalesce(u.is_anonymous,false)) into v_actor_verified;
    if not v_actor_verified then raise exception using errcode='P0001',message='A verified account is required.'; end if;
    select exists(select 1 from foreverlink_private.admin_users a where a.user_id=p_actor and a.enabled) into v_admin;
  end if;
  if p_action like 'admin.%' and p_action<>'admin.status' and not v_admin then raise exception using errcode='P0001',message='Administrator access is required.'; end if;
  if p_action in ('orders.list','orders.get','custom.create','custom.cancel','custom.notifications.update','support.create') and not v_actor_verified then raise exception using errcode='P0001',message='Sign in to continue.'; end if;
  select * into v_settings from foreverlink_private.settings where singleton;

  if p_action='catalog.list' then
    select coalesce(jsonb_agg(foreverlink_private.product_projection(p) order by p.position,p.id),'[]'::jsonb) into v_result from foreverlink_private.products p where p.published;
    return jsonb_build_object('products',v_result);
  elsif p_action='admin.status' then
    return jsonb_build_object('is_admin',v_admin);

  elsif p_action='checkout.create' then
    if p_actor is null then raise exception using errcode='P0001',message='Guest checkout is not available until secure tracking and free-claim controls are configured. Please sign in.'; end if;
    v_key:=p_payload->>'request_key';
    if v_key is null or char_length(v_key) not between 8 and 128 then raise exception using errcode='P0001',message='A valid request key is required.'; end if;
    v_subject:='user:'||p_actor::text;
    -- Serialize a request identity before checking/reusing its immutable snapshot.
    perform pg_advisory_xact_lock(hashtextextended(v_subject||':'||v_key,0));
    select * into v_order from foreverlink_private.orders where request_subject=v_subject and request_key=v_key;
    if found then
      if v_order.product_id is distinct from p_payload->>'product_id' then raise exception using errcode='P0001',message='Request key is already used for another checkout.'; end if;
      return jsonb_build_object('order',foreverlink_private.order_projection(v_order,p_actor,false,true));
    end if;
    perform foreverlink_private.consume_creation_budget(p_actor,p_action,v_key);
    select * into v_product from foreverlink_private.products where id=p_payload->>'product_id' and published for share;
    if not found then raise exception using errcode='P0001',message='This product is not available.'; end if;
    if v_product.kind='free' and not v_settings.registered_free_enabled then raise exception using errcode='P0001',message='Free gift claims are not available until delivery and allowance controls are configured.'; end if;
    v_delivery:=jsonb_strip_nulls(jsonb_build_object('email',nullif(btrim(p_payload->'delivery'->>'email'),''),'whatsapp',nullif(btrim(p_payload->'delivery'->>'whatsapp'),'')));
    if v_delivery='{}'::jsonb then raise exception using errcode='P0001',message='Select at least one delivery channel.'; end if;
    if (v_delivery ? 'email' and (char_length(v_delivery->>'email')>254 or v_delivery->>'email' !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'))
      or (v_delivery ? 'whatsapp' and v_delivery->>'whatsapp' !~ '^\+[1-9][0-9]{7,14}$') then raise exception using errcode='P0001',message='Enter valid delivery contact details.'; end if;
    v_personalization:=p_payload->'personalization';
    if v_personalization is null or jsonb_typeof(v_personalization)<>'object' or (v_personalization-array['recipient','sender','message'])<>'{}'::jsonb
      or jsonb_typeof(v_personalization->'recipient') is distinct from 'string' or char_length(btrim(v_personalization->>'recipient')) not between 1 and 120
      or jsonb_typeof(v_personalization->'sender') is distinct from 'string' or char_length(btrim(v_personalization->>'sender')) not between 1 and 120
      or jsonb_typeof(v_personalization->'message') is distinct from 'string' or char_length(btrim(v_personalization->>'message')) not between 1 and 10000 then raise exception using errcode='P0001',message='Enter a recipient, sender and message within the supported limits.'; end if;
    if p_payload ? '_pin_hash' and (jsonb_typeof(p_payload->'_pin_hash')<>'string' or char_length(p_payload->>'_pin_hash') not between 10 and 1024) then raise exception using errcode='P0001',message='Invalid gift lock configuration.'; end if;
    if v_product.kind='free' then
      v_date:=(v_now at time zone 'Asia/Kolkata')::date;
      perform pg_advisory_xact_lock(hashtextextended('free:'||p_actor::text||':'||v_date::text,0));
      v_limit:=case when v_settings.busy_period then 2 else 3 end;
      select count(*) into v_count from foreverlink_private.free_reservations where subject_id=p_actor and request_date=v_date and status in ('reserved','consumed');
      if v_count>=v_limit then raise exception using errcode='P0001',message='Your free gift allowance for this India request date is reserved or used.'; end if;
    end if;
    insert into foreverlink_private.orders(product_id,product_title,template_key,kind,purchaser_id,current_owner_id,request_subject,request_key,amount_minor,currency,status,personalization,pin_hash,original_delivery,operational_delivery)
    values(v_product.id,v_product.title,v_product.template_key,v_product.kind,p_actor,p_actor,v_subject,v_key,v_product.price_minor,v_product.currency,case when v_product.kind='paid' then 'PAYMENT_PENDING' else 'ACCEPTED' end,v_personalization,p_payload->>'_pin_hash',v_delivery,v_delivery) returning * into v_order;
    if v_product.kind='free' then
      insert into foreverlink_private.free_reservations(subject_id,request_date,order_id,admitted_limit) values(p_actor,v_date,v_order.id,v_limit);
      insert into foreverlink_private.jobs(kind,order_id,dedupe_key,payload,status) values('artifact.fulfil',v_order.id,'fulfilment:'||v_order.id::text,jsonb_build_object('order_id',v_order.id),'awaiting_implementation');
    end if;
    return jsonb_build_object('order',foreverlink_private.order_projection(v_order,p_actor,false,true));

  elsif p_action in ('checkout.status','orders.get') then
    v_id:=(p_payload->>'order_id')::uuid;
    select * into v_order from foreverlink_private.orders where id=v_id;
    if not found or not (coalesce(v_order.purchaser_id=p_actor,false) or (p_action='orders.get' and (coalesce(v_order.current_owner_id=p_actor,false) or exists(select 1 from foreverlink_private.payments where order_id=v_id and payer_id=p_actor)))
      or (p_action='checkout.status' and p_actor is null and v_order.guest_hash is not null and v_order.guest_hash=p_payload->>'_guest_hash')) then raise exception using errcode='P0001',message='Order not found or access denied.'; end if;
    v_result:=jsonb_build_object('order',foreverlink_private.order_projection(v_order,p_actor,false,p_action='checkout.status'));
    if p_action='orders.get' then
      v_result:=v_result||jsonb_build_object('payments',coalesce((select jsonb_agg(foreverlink_private.payment_projection(p) order by p.created_at) from foreverlink_private.payments p where p.order_id=v_id and p.payer_id=p_actor),'[]'::jsonb),
      'delivery_attempts',case when v_order.purchaser_id=p_actor then coalesce((select jsonb_agg(jsonb_build_object('id',d.id,'channel',d.channel,'purpose',d.purpose,'status',d.status,'accepted_at',d.accepted_at,'created_at',d.created_at) order by d.created_at) from foreverlink_private.delivery_attempts d where d.order_id=v_id),'[]'::jsonb) else '[]'::jsonb end);
    end if;
    return v_result;

  elsif p_action='orders.list' then
    return jsonb_build_object('orders',coalesce((select jsonb_agg(foreverlink_private.order_projection(o,p_actor) order by o.created_at desc) from foreverlink_private.orders o where o.purchaser_id=p_actor or o.current_owner_id=p_actor or exists(select 1 from foreverlink_private.payments p where p.order_id=o.id and p.payer_id=p_actor)),'[]'::jsonb),
      'payments',coalesce((select jsonb_agg(foreverlink_private.payment_projection(p) order by p.created_at desc) from foreverlink_private.payments p where p.payer_id=p_actor),'[]'::jsonb),
      'tickets',coalesce((select jsonb_agg(foreverlink_private.ticket_projection(t,p_actor) order by t.created_at desc) from foreverlink_private.custom_tickets t where t.customer_id=p_actor),'[]'::jsonb));

  elsif p_action='payment.prepare' then
    select * into v_order from foreverlink_private.orders where id=(p_payload->>'order_id')::uuid;
    if v_order.source='custom' then
      -- All custom commercial mutations acquire ticket -> order -> payment.
      select * into v_ticket from foreverlink_private.custom_tickets where order_id=v_order.id for update;
    end if;
    select * into v_order from foreverlink_private.orders where id=(p_payload->>'order_id')::uuid for update;
    if not found or p_actor is null or v_order.purchaser_id is distinct from p_actor then raise exception using errcode='P0001',message='Order not found or access denied.'; end if;
    if v_order.kind<>'paid' then raise exception using errcode='P0001',message='This order does not require a payment.'; end if;
    v_purpose:=case when v_order.source='custom' then 'custom_initial' else 'purchase' end;
    if p_payload ? 'purpose' and p_payload->>'purpose' not in (v_purpose,'purchase') then raise exception using errcode='P0001',message='This payment purpose is not available.'; end if;
    select * into v_payment from foreverlink_private.payments where order_id=v_order.id and purpose=v_purpose;
    if found then return jsonb_build_object('payment',foreverlink_private.payment_projection(v_payment)); end if;
    if v_order.status<>'PAYMENT_PENDING' then raise exception using errcode='P0001',message='This order is not awaiting payment.'; end if;
    if v_order.source='custom' and not exists(select 1 from foreverlink_private.custom_tickets t where t.order_id=v_order.id and t.status='PAYMENT_PENDING' and t.amount_minor=v_order.amount_minor and t.currency=v_order.currency and nullif(btrim(t.scope),'') is not null and nullif(btrim(t.revision_terms),'') is not null) then raise exception using errcode='P0001',message='A persisted agreed quote is required before payment.'; end if;
    insert into foreverlink_private.payments(order_id,payer_id,purpose,amount_minor,currency) values(v_order.id,p_actor,v_purpose,v_order.amount_minor,v_order.currency) returning * into v_payment;
    return jsonb_build_object('payment',foreverlink_private.payment_projection(v_payment));

  elsif p_action='payment.attach' then
    v_provider_order:=p_payload->>'provider_order_id';
    if v_provider_order is null or v_provider_order !~ '^[A-Za-z0-9_-]{3,200}$' then raise exception using errcode='P0001',message='Invalid provider order reference.'; end if;
    select * into v_payment from foreverlink_private.payments where id=(p_payload->>'payment_id')::uuid for update;
    if not found then raise exception using errcode='P0001',message='Payment not found.'; end if;
    if v_payment.provider_order_id is not null and v_payment.provider_order_id<>v_provider_order then raise exception using errcode='P0001',message='Payment is already associated with a provider order.'; end if;
    update foreverlink_private.payments set provider_order_id=v_provider_order where id=v_payment.id returning * into v_payment;
    return jsonb_build_object('payment',foreverlink_private.payment_projection(v_payment));

  elsif p_action='payment.record' then
    v_event_id:=p_payload->>'provider_event_id'; v_provider_order:=p_payload->>'provider_order_id'; v_provider_payment:=p_payload->>'provider_payment_id';
    v_amount:=(p_payload->>'amount_minor')::bigint; v_currency:=p_payload->>'currency'; v_status:=lower(p_payload->>'status');
    if v_event_id is null or char_length(v_event_id) not between 1 and 240 or v_provider_payment is null or v_provider_payment !~ '^[A-Za-z0-9_-]{3,200}$' or v_status not in ('captured','authorized','failed') then raise exception using errcode='P0001',message='Invalid payment event.'; end if;
    select * into v_payment from foreverlink_private.payments where provider_order_id=v_provider_order;
    if found then
      select * into v_ticket from foreverlink_private.custom_tickets where order_id=v_payment.order_id for update;
      select * into v_order from foreverlink_private.orders where id=v_payment.order_id for update;
    end if;
    select * into v_payment from foreverlink_private.payments where provider_order_id=v_provider_order for update;
    if not found or v_amount is distinct from v_payment.amount_minor or v_currency is distinct from v_payment.currency then raise exception using errcode='P0001',message='Payment event does not match its authoritative order.'; end if;
    if v_payment.provider_payment_id is not null and v_payment.provider_payment_id<>v_provider_payment then raise exception using errcode='P0001',message='Payment reference conflict requires reconciliation.'; end if;
    v_facts:=jsonb_build_object('provider_order_id',v_provider_order,'provider_payment_id',v_provider_payment,'amount_minor',v_amount,'currency',v_currency,'status',v_status);
    select facts into v_existing_facts from foreverlink_private.provider_events where provider_event_id=v_event_id;
    if found and v_existing_facts is distinct from v_facts then raise exception using errcode='P0001',message='Provider event identity conflict.'; end if;
    insert into foreverlink_private.provider_events(provider_event_id,event_type,payment_id,facts) values(v_event_id,'payment',v_payment.id,v_facts) on conflict(provider_event_id) do nothing;
    select facts into v_existing_facts from foreverlink_private.provider_events where provider_event_id=v_event_id;
    if v_existing_facts is distinct from v_facts then raise exception using errcode='P0001',message='Provider event identity conflict.'; end if;
    select * into v_order from foreverlink_private.orders where id=v_payment.order_id for update;
    if v_status='captured' and v_payment.status<>'captured' then
      update foreverlink_private.payments set status='captured',provider_payment_id=v_provider_payment,paid_at=v_now,receipt_reference='FL-R-'||upper(replace(id::text,'-','')) where id=v_payment.id returning * into v_payment;
      update foreverlink_private.orders set paid_at=coalesce(paid_at,v_now),status=case when status='PAYMENT_PENDING' then 'PAID' else status end where id=v_order.id returning * into v_order;
      if v_order.source='custom' then update foreverlink_private.custom_tickets set status='PAID' where order_id=v_order.id and status='PAYMENT_PENDING'; end if;
      insert into foreverlink_private.jobs(kind,order_id,dedupe_key,payload,status) values('notification.payment_confirmed',v_order.id,'payment-confirmed:'||v_payment.id::text,jsonb_build_object('payment_id',v_payment.id,'order_id',v_order.id),'awaiting_configuration') on conflict(dedupe_key) do nothing;
      if v_order.source='standard' then
        insert into foreverlink_private.jobs(kind,order_id,dedupe_key,payload,status,available_at) values('artifact.fulfil',v_order.id,'fulfilment:'||v_order.id::text,jsonb_build_object('order_id',v_order.id),'awaiting_implementation',v_now+interval '5 minutes'+random()*interval '5 minutes') on conflict(dedupe_key) do nothing;
      end if;
    elsif v_payment.status<>'captured' then
      -- Non-captured attempts must not pin the canonical provider payment identity;
      -- a later successful retry may have a distinct Razorpay payment reference.
      update foreverlink_private.payments set status=v_status where id=v_payment.id returning * into v_payment;
    end if;
    return jsonb_build_object('payment',foreverlink_private.payment_projection(v_payment),'order',foreverlink_private.order_projection(v_order,v_payment.payer_id));

  elsif p_action='payment.refund' then
    v_event_id:=p_payload->>'provider_event_id'; v_provider_order:=p_payload->>'provider_order_id'; v_provider_payment:=p_payload->>'provider_payment_id';
    v_amount:=(p_payload->>'amount_minor')::bigint; v_currency:=p_payload->>'currency'; v_status:=lower(p_payload->>'status');
    if v_event_id is null or char_length(v_event_id) not between 1 and 240 or p_payload->>'provider_refund_id' is null or v_status not in ('pending','processed','failed') then raise exception using errcode='P0001',message='Invalid refund event.'; end if;
    select * into v_payment from foreverlink_private.payments where provider_order_id=v_provider_order and provider_payment_id=v_provider_payment and status='captured';
    if found then
      select * into v_ticket from foreverlink_private.custom_tickets where order_id=v_payment.order_id for update;
      select * into v_order from foreverlink_private.orders where id=v_payment.order_id for update;
    end if;
    select * into v_payment from foreverlink_private.payments where provider_order_id=v_provider_order and provider_payment_id=v_provider_payment and status='captured' for update;
    if not found or v_currency is distinct from v_payment.currency then raise exception using errcode='P0001',message='Refund payment not found.'; end if;
    select * into v_refund from foreverlink_private.refunds where payment_id=v_payment.id and amount_minor=v_amount and currency=v_currency and (provider_refund_id=p_payload->>'provider_refund_id' or (provider_refund_id is null and status in ('requested','submitted'))) order by requested_at limit 1 for update;
    if not found then raise exception using errcode='P0001',message='No matching requested refund exists; manual reconciliation is required.'; end if;
    v_facts:=jsonb_build_object('provider_order_id',v_provider_order,'provider_payment_id',v_provider_payment,'provider_refund_id',p_payload->>'provider_refund_id','amount_minor',v_amount,'currency',v_currency,'status',v_status);
    select facts into v_existing_facts from foreverlink_private.provider_events where provider_event_id=v_event_id;
    if found and v_existing_facts is distinct from v_facts then raise exception using errcode='P0001',message='Provider event identity conflict.'; end if;
    insert into foreverlink_private.provider_events(provider_event_id,event_type,payment_id,facts) values(v_event_id,'refund',v_payment.id,v_facts) on conflict(provider_event_id) do nothing;
    select facts into v_existing_facts from foreverlink_private.provider_events where provider_event_id=v_event_id;
    if v_existing_facts is distinct from v_facts then raise exception using errcode='P0001',message='Provider event identity conflict.'; end if;
    if v_refund.status<>'processed' then
      update foreverlink_private.refunds set provider_refund_id=p_payload->>'provider_refund_id',status=v_status,confirmed_at=case when v_status='processed' then v_now else null end where id=v_refund.id returning * into v_refund;
      if v_status='processed' then
        update foreverlink_private.custom_tickets set status='CANCELLED' where id=v_refund.ticket_id and status='CANCELLATION_PENDING';
        update foreverlink_private.orders set status='CANCELLED' where id=v_payment.order_id and status='CANCELLATION_PENDING';
      end if;
    end if;
    return jsonb_build_object('refund',jsonb_build_object('id',v_refund.id,'payment_id',v_refund.payment_id,'amount_minor',v_refund.amount_minor,'currency',v_refund.currency,'status',v_refund.status,'confirmed_at',v_refund.confirmed_at));

  elsif p_action='custom.create' then
    if p_payload->'accepted' is distinct from 'true'::jsonb or nullif(btrim(p_payload->>'terms_version'),'') is null or char_length(p_payload->>'terms_version')>100 then raise exception using errcode='P0001',message='Accept the current custom order terms before continuing.'; end if;
    v_key:=p_payload->>'request_key';
    if v_key is null or char_length(v_key) not between 8 and 128 then raise exception using errcode='P0001',message='A valid request key is required.'; end if;
    perform foreverlink_private.consume_creation_budget(p_actor,p_action,v_key);
    insert into foreverlink_private.custom_tickets(customer_id,request_key,terms_version) values(p_actor,v_key,btrim(p_payload->>'terms_version')) on conflict(customer_id,request_key) do nothing;
    select * into v_ticket from foreverlink_private.custom_tickets where customer_id=p_actor and request_key=v_key;
    if v_ticket.terms_version<>btrim(p_payload->>'terms_version') then raise exception using errcode='P0001',message='Request key is already associated with another terms acceptance.'; end if;
    return jsonb_build_object('ticket',foreverlink_private.ticket_projection(v_ticket,p_actor),'username',(select username from public.profiles where id=p_actor));

  elsif p_action='custom.cancel' then
    select * into v_ticket from foreverlink_private.custom_tickets where id=(p_payload->>'ticket_id')::uuid and customer_id=p_actor for update;
    if not found then raise exception using errcode='P0001',message='Ticket not found or access denied.'; end if;
    if v_ticket.order_id is not null then perform 1 from foreverlink_private.orders where id=v_ticket.order_id for update; end if;
    if v_ticket.cancellation_requested_at is not null then return jsonb_build_object('ticket',foreverlink_private.ticket_projection(v_ticket,p_actor)); end if;
    if v_ticket.status<>'PAID' or v_ticket.design_started_at is not null then raise exception using errcode='P0001',message='Contact support to discuss cancellation at this stage.'; end if;
    if nullif(btrim(p_payload->>'reason'),'') is null or char_length(p_payload->>'reason')>2000 then raise exception using errcode='P0001',message='Enter a cancellation reason within 2000 characters.'; end if;
    update foreverlink_private.custom_tickets set cancellation_requested_at=v_now,status_at_request=status,cancellation_reason=btrim(p_payload->>'reason'),refund_entitlement='FULL',status='CANCELLATION_PENDING' where id=v_ticket.id returning * into v_ticket;
    update foreverlink_private.orders set status='CANCELLATION_PENDING' where id=v_ticket.order_id;
    insert into foreverlink_private.refunds(payment_id,ticket_id,amount_minor,currency)
      select id,v_ticket.id,amount_minor,currency from foreverlink_private.payments where order_id=v_ticket.order_id and status='captured' and purpose='custom_initial' on conflict(ticket_id,payment_id) do nothing;
    return jsonb_build_object('ticket',foreverlink_private.ticket_projection(v_ticket,p_actor));

  elsif p_action='custom.notifications.update' then
    select * into v_ticket from foreverlink_private.custom_tickets where id=(p_payload->>'ticket_id')::uuid for update;
    if not found or (not v_admin and v_ticket.customer_id is distinct from p_actor) then raise exception using errcode='P0001',message='Ticket not found or access denied.'; end if;
    if v_ticket.released_at is not null and not v_admin then raise exception using errcode='P0001',message='Contact support to change notification details after release.'; end if;
    v_channels:=p_payload->'channels';
    if v_channels is null or jsonb_typeof(v_channels)<>'array' or jsonb_array_length(v_channels)>2 or exists(select 1 from jsonb_array_elements(v_channels) x where x not in ('"email"'::jsonb,'"whatsapp"'::jsonb)) or (select count(*) from jsonb_array_elements(v_channels))<>(select count(distinct x) from jsonb_array_elements(v_channels) x) then raise exception using errcode='P0001',message='Choose Email, WhatsApp, Both or No Notification.'; end if;
    v_delivery:=jsonb_strip_nulls(jsonb_build_object('email',case when v_channels ? 'email' then nullif(btrim(p_payload->'delivery'->>'email'),'') end,'whatsapp',case when v_channels ? 'whatsapp' then nullif(btrim(p_payload->'delivery'->>'whatsapp'),'') end));
    if (v_channels ? 'email' and (not (v_delivery ? 'email') or char_length(v_delivery->>'email')>254 or v_delivery->>'email' !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$')) or (v_channels ? 'whatsapp' and (not (v_delivery ? 'whatsapp') or v_delivery->>'whatsapp' !~ '^\+[1-9][0-9]{7,14}$')) then raise exception using errcode='P0001',message='Enter a valid buyer-controlled contact for each selected channel.'; end if;
    update foreverlink_private.custom_tickets set notification_channels=v_channels,notification_delivery=v_delivery,original_notification_delivery=coalesce(original_notification_delivery,v_delivery) where id=v_ticket.id returning * into v_ticket;
    if v_admin then insert into foreverlink_private.admin_activity(actor_id,action,target_id) values(p_actor,p_action,v_ticket.id::text); end if;
    return jsonb_build_object('ticket',foreverlink_private.ticket_projection(v_ticket,p_actor,v_admin));

  elsif p_action='support.create' then
    v_key:=p_payload->>'request_key';
    if v_key is null or char_length(v_key) not between 8 and 128 or nullif(btrim(p_payload->>'subject'),'') is null or char_length(p_payload->>'subject')>160 or nullif(btrim(p_payload->>'message'),'') is null or char_length(p_payload->>'message')>10000 then raise exception using errcode='P0001',message='Enter a subject and message within the supported limits.'; end if;
    if p_actor is null and coalesce(p_payload->>'_guest_hash','') !~ '^[a-f0-9]{64}$' then raise exception using errcode='P0001',message='A valid support request session is required.'; end if;
    if nullif(btrim(p_payload->>'email'),'') is not null and (char_length(p_payload->>'email')>254 or p_payload->>'email' !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$') then raise exception using errcode='P0001',message='Enter a valid email address.'; end if;
    v_subject:=case when p_actor is not null then 'user:'||p_actor::text else 'guest:'||(p_payload->>'_guest_hash') end;
    perform foreverlink_private.consume_creation_budget(p_actor,p_action,v_key);
    insert into foreverlink_private.support_requests(customer_id,request_subject,request_key,subject,message,email,order_reference) values(p_actor,v_subject,v_key,btrim(p_payload->>'subject'),btrim(p_payload->>'message'),nullif(btrim(p_payload->>'email'),''),left(nullif(btrim(p_payload->>'order_reference'),''),120)) on conflict(request_subject,request_key) do nothing;
    select * into v_support from foreverlink_private.support_requests where request_subject=v_subject and request_key=v_key;
    return jsonb_build_object('reference',v_support.reference);

  elsif p_action='admin.overview' then
    return jsonb_build_object('products',coalesce((select jsonb_agg(foreverlink_private.product_projection(p) order by p.position) from foreverlink_private.products p),'[]'::jsonb),
      'orders',coalesce((select jsonb_agg(foreverlink_private.order_projection(o,p_actor,true) order by o.created_at desc) from foreverlink_private.orders o),'[]'::jsonb),
      'tickets',coalesce((select jsonb_agg(foreverlink_private.ticket_projection(t,p_actor,true) order by t.created_at desc) from foreverlink_private.custom_tickets t),'[]'::jsonb),
      'support_requests',coalesce((select jsonb_agg(jsonb_build_object('id',s.id,'reference',s.reference,'subject',s.subject,'message',s.message,'email',s.email,'order_reference',s.order_reference,'status',s.status,'created_at',s.created_at) order by s.created_at desc) from foreverlink_private.support_requests s),'[]'::jsonb),
      'jobs',coalesce((select jsonb_agg(jsonb_build_object('id',j.id,'kind',j.kind,'order_id',j.order_id,'status',j.status,'available_at',j.available_at,'attempts',j.attempts,'last_error',j.last_error,'created_at',j.created_at) order by j.created_at desc) from foreverlink_private.jobs j),'[]'::jsonb),
      'payments',coalesce((select jsonb_agg(foreverlink_private.payment_projection(p) order by p.created_at desc) from foreverlink_private.payments p),'[]'::jsonb),
      'settings',jsonb_build_object('busy_period',v_settings.busy_period,'registered_free_enabled',v_settings.registered_free_enabled,'guest_paid_enabled',false,'guest_free_enabled',false,'paid_hosting_months',6,'paid_grace_days',7,'free_hosting_hours',24,'extension_6_price_minor',v_settings.extension_6_price_minor,'extension_12_price_minor',v_settings.extension_12_price_minor,'extension_currency',v_settings.extension_currency));

  elsif p_action='admin.catalog.update' then
    select * into v_product from foreverlink_private.products where id=p_payload->>'product_id' for update;
    if not found then raise exception using errcode='P0001',message='Product not found.'; end if;
    if p_payload ? 'price_minor' and (v_product.kind<>'paid' or (p_payload->>'price_minor')::bigint not between 1 and 1000000000) then raise exception using errcode='P0001',message='Set a valid minor-unit amount for a paid product.'; end if;
    if p_payload ? 'currency' and (v_product.kind<>'paid' or coalesce(p_payload->>'currency','') !~ '^[A-Z]{3}$') then raise exception using errcode='P0001',message='Set a valid transaction currency for a paid product.'; end if;
    if p_payload ? 'published' and jsonb_typeof(p_payload->'published')<>'boolean' then raise exception using errcode='P0001',message='Publication must be true or false.'; end if;
    update foreverlink_private.products set price_minor=case when p_payload ? 'price_minor' then (p_payload->>'price_minor')::bigint else price_minor end,currency=case when p_payload ? 'currency' then p_payload->>'currency' else currency end,published=case when p_payload ? 'published' then (p_payload->>'published')::boolean else published end,updated_at=v_now where id=v_product.id returning * into v_product;
    insert into foreverlink_private.admin_activity(actor_id,action,target_id,details) values(p_actor,p_action,v_product.id,jsonb_build_object('price_minor',v_product.price_minor,'currency',v_product.currency,'published',v_product.published));
    return jsonb_build_object('product',foreverlink_private.product_projection(v_product));

  elsif p_action in ('admin.custom.quote','admin.custom.start','admin.custom.approve','admin.custom.attach','admin.custom.release') then
    select * into v_ticket from foreverlink_private.custom_tickets where id=(p_payload->>'ticket_id')::uuid for update;
    if not found then raise exception using errcode='P0001',message='Ticket not found.'; end if;
    if v_ticket.order_id is not null then
      -- Lock before testing intent absence, so payment.prepare cannot slip an old-priced intent between check and update.
      select * into v_order from foreverlink_private.orders where id=v_ticket.order_id for update;
    end if;
    if p_action='admin.custom.quote' then
      v_amount:=(p_payload->>'amount_minor')::bigint; v_currency:=p_payload->>'currency';
      if v_ticket.status not in ('REQUESTED','PAYMENT_PENDING') or v_ticket.design_started_at is not null or exists(select 1 from foreverlink_private.payments where order_id=v_ticket.order_id ) then raise exception using errcode='P0001',message='A started quote or a quote with a payment intent cannot be overwritten.'; end if;
      if v_amount is null or v_amount not between 1 and 1000000000 or coalesce(v_currency,'') !~ '^[A-Z]{3}$' or nullif(btrim(p_payload->>'scope'),'') is null or char_length(p_payload->>'scope')>10000 or nullif(btrim(p_payload->>'revision_terms'),'') is null or char_length(p_payload->>'revision_terms')>4000 then raise exception using errcode='P0001',message='Record the agreed scope, revision terms, amount and currency.'; end if;
      if v_ticket.order_id is null then
        insert into foreverlink_private.orders(source,product_title,kind,purchaser_id,current_owner_id,request_subject,request_key,amount_minor,currency,status)
        values('custom','Custom order '||v_ticket.reference,'paid',v_ticket.customer_id,v_ticket.customer_id,'custom:'||v_ticket.id::text,'custom-quote-'||v_ticket.id::text,v_amount,v_currency,'PAYMENT_PENDING') returning * into v_order;
      else
        update foreverlink_private.orders set amount_minor=v_amount,currency=v_currency where id=v_ticket.order_id and status='PAYMENT_PENDING' returning * into v_order;
        if not found then raise exception using errcode='P0001',message='This quote is no longer editable.'; end if;
        update foreverlink_private.payments set amount_minor=v_amount,currency=v_currency where order_id=v_order.id and provider_order_id is null and status='created';
      end if;
      update foreverlink_private.custom_tickets set scope=btrim(p_payload->>'scope'),revision_terms=btrim(p_payload->>'revision_terms'),amount_minor=v_amount,currency=v_currency,order_id=v_order.id,status='PAYMENT_PENDING' where id=v_ticket.id returning * into v_ticket;
    elsif p_action='admin.custom.start' then
      if v_ticket.status<>'PAID' or v_ticket.cancellation_requested_at is not null or not exists(select 1 from foreverlink_private.payments where order_id=v_ticket.order_id and purpose='custom_initial' and status='captured' and amount_minor=v_ticket.amount_minor and currency=v_ticket.currency) then raise exception using errcode='P0001',message='Full verified payment and no preserved cancellation are required before design starts.'; end if;
      update foreverlink_private.custom_tickets set status='IN_PROGRESS',design_started_at=v_now where id=v_ticket.id returning * into v_ticket;
    elsif p_action='admin.custom.approve' then
      if v_ticket.status not in ('IN_PROGRESS','APPROVED') or v_ticket.cancellation_requested_at is not null then raise exception using errcode='P0001',message='Only active paid design work can record final approval.'; end if;
      if nullif(btrim(p_payload->>'approval_note'),'') is null or char_length(p_payload->>'approval_note')>2000 then raise exception using errcode='P0001',message='Record the final WhatsApp customer approval.'; end if;
      update foreverlink_private.custom_tickets set status='APPROVED',approval_recorded_at=v_now,approval_note=btrim(p_payload->>'approval_note'),approval_recorded_by=p_actor where id=v_ticket.id returning * into v_ticket;
    elsif p_action='admin.custom.attach' then
      v_url:=p_payload->>'artifact_url';
      if v_ticket.released_at is not null or v_ticket.status not in ('IN_PROGRESS','APPROVED') then raise exception using errcode='P0001',message='Only unreleased active design work can attach an artifact.'; end if;
      -- The API additionally enforces its exact configured origin allowlist.
      if v_url is null or char_length(v_url)>2000 or v_url !~ '^https://[A-Za-z0-9.-]+(:[0-9]{1,5})?(/[^[:space:]#]*)?$' or v_url ~* '(DemoUrl|[?&]orderId=Demo)' then raise exception using errcode='P0001',message='Attach an HTTPS artifact from an explicitly allowed origin, not a demo.'; end if;
      insert into foreverlink_private.artifacts(order_id,artifact_url) values(v_ticket.order_id,v_url) on conflict(order_id) do update set artifact_url=excluded.artifact_url where foreverlink_private.artifacts.released_at is null;
    elsif p_action='admin.custom.release' then
      if v_ticket.released_at is not null then return jsonb_build_object('ticket',foreverlink_private.ticket_projection(v_ticket,p_actor,true)); end if;
      if v_ticket.status<>'APPROVED' or v_ticket.approval_recorded_at is null or v_ticket.design_started_at is null or v_ticket.cancellation_requested_at is not null
        or not exists(select 1 from foreverlink_private.payments where order_id=v_ticket.order_id and purpose='custom_initial' and status='captured' and amount_minor=v_ticket.amount_minor and currency=v_ticket.currency)
        or not exists(select 1 from foreverlink_private.artifacts where order_id=v_ticket.order_id and artifact_url is not null and deleted_at is null) then raise exception using errcode='P0001',message='Verified full payment, started design, recorded customer approval and a real attached artifact are required.'; end if;
      if v_ticket.notification_channels is null then raise exception using errcode='P0001',message='Select release notifications or explicitly choose No Notification before release.'; end if;
      update foreverlink_private.custom_tickets set status='READY',released_at=v_now where id=v_ticket.id returning * into v_ticket;
      update foreverlink_private.orders set status='READY',ready_at=v_now,expires_at=v_now+interval '6 months' where id=v_ticket.order_id;
      update foreverlink_private.artifacts set released_at=v_now where order_id=v_ticket.order_id;
      insert into foreverlink_private.jobs(kind,order_id,dedupe_key,payload,status)
        select 'notification.custom_release',v_ticket.order_id,'custom-release:'||v_ticket.id::text||':'||ch,jsonb_build_object('ticket_id',v_ticket.id,'channel',ch),'awaiting_configuration' from jsonb_array_elements_text(v_ticket.notification_channels) ch on conflict(dedupe_key) do nothing;
    end if;
    insert into foreverlink_private.admin_activity(actor_id,action,target_id) values(p_actor,p_action,v_ticket.id::text);
    return jsonb_build_object('ticket',foreverlink_private.ticket_projection(v_ticket,p_actor,true));

  elsif p_action='admin.support.update' then
    v_status:=p_payload->>'status';
    if v_status not in ('open','in_progress','resolved','closed') then raise exception using errcode='P0001',message='Choose a valid support status.'; end if;
    update foreverlink_private.support_requests set status=v_status where id=(p_payload->>'request_id')::uuid returning * into v_support;
    if not found then raise exception using errcode='P0001',message='Support request not found.'; end if;
    insert into foreverlink_private.admin_activity(actor_id,action,target_id,details) values(p_actor,p_action,v_support.id::text,jsonb_build_object('status',v_status));
    return jsonb_build_object('request',jsonb_build_object('id',v_support.id,'reference',v_support.reference,'subject',v_support.subject,'message',v_support.message,'email',v_support.email,'order_reference',v_support.order_reference,'status',v_support.status,'created_at',v_support.created_at));

  elsif p_action='jobs.claim' then
    v_limit:=greatest(1,least(coalesce((p_payload->>'limit')::int,10),50));
    with candidates as (
      select id from foreverlink_private.jobs where status='pending' and available_at<=v_now and kind in ('notification.payment_confirmed','notification.custom_release') order by available_at,id for update skip locked limit v_limit
    ), claimed as (
      update foreverlink_private.jobs j set status='running',lease_until=v_now+interval '5 minutes',attempts=attempts+1 from candidates c where j.id=c.id returning j.*
    ) select coalesce(jsonb_agg(jsonb_build_object('id',id,'kind',kind,'order_id',order_id,'payload',payload,'status',status,'lease_until',lease_until,'attempts',attempts)),'[]'::jsonb) into v_result from claimed;
    return jsonb_build_object('jobs',v_result);
  elsif p_action='jobs.finish' then
    if jsonb_typeof(p_payload->'success') is distinct from 'boolean' then raise exception using errcode='P0001',message='A job outcome is required.'; end if;
    select * into v_job from foreverlink_private.jobs where id=(p_payload->>'job_id')::uuid for update;
    if not found or v_job.status<>'running' or v_job.kind not in ('notification.payment_confirmed','notification.custom_release') then raise exception using errcode='P0001',message='Only a leased implemented notification job can be completed.'; end if;
    update foreverlink_private.jobs set status=case when (p_payload->>'success')::boolean then 'succeeded' else 'failed' end,finished_at=v_now,lease_until=null,last_error=case when (p_payload->>'success')::boolean then null else left(coalesce(p_payload->>'error','Provider action failed.'),500) end where id=v_job.id returning * into v_job;
    -- Finishing a job does not fake gift-ready provider acceptance or alter release.
    return jsonb_build_object('job',jsonb_build_object('id',v_job.id,'kind',v_job.kind,'status',v_job.status,'finished_at',v_job.finished_at));
  end if;
  raise exception using errcode='P0001',message='This backend action is not available.';
exception
  when invalid_text_representation or numeric_value_out_of_range or invalid_parameter_value or null_value_not_allowed then raise exception using errcode='P0001',message='Invalid request values.';
  when check_violation or not_null_violation then raise exception using errcode='P0001',message='Request violates the supported business constraints.';
  when unique_violation then raise exception using errcode='P0001',message='Request conflicts with an existing record; retry with its original reference.';
end;
$$;

revoke all on function foreverlink_private.product_projection(foreverlink_private.products) from public,anon,authenticated,service_role;
revoke all on function foreverlink_private.payment_projection(foreverlink_private.payments) from public,anon,authenticated,service_role;
revoke all on function foreverlink_private.order_projection(foreverlink_private.orders,uuid,boolean,boolean) from public,anon,authenticated,service_role;
revoke all on function foreverlink_private.ticket_projection(foreverlink_private.custom_tickets,uuid,boolean) from public,anon,authenticated,service_role;
revoke all on function foreverlink_private.consume_creation_budget(uuid,text,text) from public,anon,authenticated,service_role;
revoke all on function public.fl_backend(text,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.fl_backend(text,uuid,jsonb) to service_role;
comment on function public.fl_backend(text,uuid,jsonb) is 'Service-only transaction boundary. foreverlink-api validates actor/provider/worker identity and strips client underscore fields before invocation.';
