-- Coupon admissions and provider evidence are service-only. The catalogue and
-- original order price remain independent of the discount snapshot.
create table foreverlink_private.coupons (
 id uuid primary key default gen_random_uuid(),
 code text not null unique check (code ~ '^[A-Z0-9][A-Z0-9_-]{0,39}$'),
 product_id text references foreverlink_private.products(id) on delete restrict,
 discount_bps integer not null check (discount_bps between 1 and 10000),
 redemption_limit integer not null check (redemption_limit > 0),
 active boolean not null default true,
 created_at timestamptz not null default clock_timestamp()
);

create table foreverlink_private.coupon_attempts (
 id uuid primary key default gen_random_uuid(),
 coupon_id uuid not null references foreverlink_private.coupons(id) on delete restrict,
 order_id uuid not null references foreverlink_private.orders(id) on delete restrict,
 purchaser_id uuid references auth.users(id) on delete set null,
 original_amount_minor bigint not null check (original_amount_minor > 0),
 amount_minor bigint not null check (amount_minor = 0 or amount_minor >= 100),
 provider_mode text not null check (provider_mode in ('live','test')),
 provider_key_id text,
 provider_account_id text,
 provider_reference text generated always as ('flc_'||replace(id::text,'-','')) stored unique,
 provider_link_id text unique,
 provider_order_id text unique,
 checkout_url text,
 status text not null check (status in ('reserved','redeemed','released')),
 setup_state text not null check (setup_state in ('creating','unknown','ready','pending','mismatch','closed')),
 setup_claim uuid,
 expires_at timestamptz,
 next_check_at timestamptz,
 customer_check_after timestamptz not null default '-infinity',
 payment_id uuid unique references foreverlink_private.payments(id) on delete restrict,
 redeemed_at timestamptz,
 released_at timestamptz,
 late_provider_payment_id text unique,
 attention_at timestamptz,
 mismatch_provider_payment_id text,
 mismatch_at timestamptz,
 created_at timestamptz not null default clock_timestamp(),
 check (amount_minor <= original_amount_minor),
 check ((amount_minor = 0 and expires_at is null) or (amount_minor >= 100 and expires_at is not null)),
 check (status <> 'redeemed' or redeemed_at is not null)
);

create unique index fl_coupon_one_use_per_purchaser on foreverlink_private.coupon_attempts(coupon_id,provider_mode,purchaser_id)
 where status in ('reserved','redeemed');
create unique index fl_coupon_one_use_per_order on foreverlink_private.coupon_attempts(order_id)
 where status in ('reserved','redeemed');
create index fl_coupon_order_history on foreverlink_private.coupon_attempts(order_id,created_at desc);
create index fl_coupon_checks_due on foreverlink_private.coupon_attempts(provider_mode,next_check_at) where next_check_at is not null;
alter table foreverlink_private.coupons enable row level security;
alter table foreverlink_private.coupon_attempts enable row level security;
revoke all on foreverlink_private.coupons,foreverlink_private.coupon_attempts from public,anon,authenticated,service_role;

alter table foreverlink_private.orders add column coupon_confirmed_at timestamptz;
alter table foreverlink_private.orders add constraint fl_zero_coupon_live_order
 check (coupon_confirmed_at is null or (payment_mode='live' and source='standard' and kind='paid' and paid_at is null));

create function foreverlink_private.coupon_product(p foreverlink_private.products) returns boolean
language sql stable set search_path='' as $$
 select p.published and p.kind='paid' and p.price_minor>0 and p.currency='INR' and p.template_version=2
 and p.template_key in ('hold-me-close','promises-i-made','warm-of-kiss','melody-secret','valentine-edition','night-sky-love');
$$;

create function foreverlink_private.coupon_breakdown(c foreverlink_private.coupons,base bigint,total bigint)
returns jsonb language sql stable set search_path='' as $$
 select jsonb_build_object('code',c.code,'discount_bps',c.discount_bps,'original_amount_minor',base,
   'discount_minor',base-total,'amount_minor',total,'currency','INR');
$$;

create function foreverlink_private.coupon_checkout_state(a foreverlink_private.coupon_attempts)
returns jsonb language sql stable set search_path='' as $$
 select case when a.id is null then jsonb_build_object('state','none') else (
  select jsonb_strip_nulls(jsonb_build_object(
    'state',case when a.status='redeemed' then 'confirmed'
      when a.attention_at is not null or a.setup_state='mismatch' then 'needs_attention'
      when a.status='released' then 'expired'
      when a.setup_state='ready' and a.expires_at>statement_timestamp() then 'open' else 'pending' end,
    'coupon',foreverlink_private.coupon_breakdown(c,a.original_amount_minor,a.amount_minor),
    'expires_at',a.expires_at,
    'checkout_url',case when a.status='reserved' and a.setup_state='ready' and a.expires_at>statement_timestamp() then a.checkout_url end,
    'attempt',jsonb_build_object('id',a.id,'order_id',a.order_id,'provider_mode',a.provider_mode,'provider_reference',a.provider_reference,
      'provider_link_id',a.provider_link_id,'provider_order_id',a.provider_order_id,'expires_at',a.expires_at,'amount_minor',a.amount_minor,'currency','INR',
      'product_slug',(select p.slug from foreverlink_private.orders o join foreverlink_private.products p on p.id=o.product_id where o.id=a.order_id))))
  from foreverlink_private.coupons c where c.id=a.coupon_id) end;
$$;

-- Retain the legacy amount for orders without coupons. For a redeemed positive
-- coupon only its exact verified payment can establish release entitlement.
create function foreverlink_private.has_gift_settlement(o foreverlink_private.orders)
returns boolean language sql stable set search_path='' as $$
 select case
   when a.id is null then exists(select 1 from foreverlink_private.payments p where p.order_id=o.id
     and p.status='captured' and p.provider_mode='live' and p.provider_payment_id is not null
     and p.amount_minor=o.amount_minor and p.currency=o.currency)
   when a.amount_minor=0 then o.coupon_confirmed_at is not null and a.redeemed_at=o.coupon_confirmed_at
   else exists(select 1 from foreverlink_private.payments p where p.id=a.payment_id and p.order_id=o.id
     and p.status='captured' and p.provider_mode='live' and p.provider_payment_id is not null
     and p.amount_minor=a.amount_minor and p.currency=o.currency)
  end
 from (select 1) seed
 left join foreverlink_private.coupon_attempts a on a.order_id=o.id and a.status='redeemed' and a.provider_mode='live'
   and a.original_amount_minor=o.amount_minor;
$$;

create function foreverlink_private.queue_coupon_gift(p_order uuid) returns void
language sql set search_path='' as $$
 insert into foreverlink_private.jobs(kind,order_id,dedupe_key,status)
 values('artifact.fulfil',p_order,'fulfilment:'||p_order,'pending')
 on conflict(dedupe_key) do update set status='pending',
   max_attempts=greatest(foreverlink_private.jobs.max_attempts,foreverlink_private.jobs.attempts+1),
   available_at=clock_timestamp(),finished_at=null,last_error=null
 where foreverlink_private.jobs.status in ('failed','succeeded','awaiting_implementation');
$$;

create function public.fl_coupon(p_action text,p_actor uuid default null,p_payload jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
#variable_conflict use_column
declare
 c foreverlink_private.coupons%rowtype;
 a foreverlink_private.coupon_attempts%rowtype;
 leased_attempt foreverlink_private.coupon_attempts%rowtype;
 o foreverlink_private.orders%rowtype;
 product foreverlink_private.products%rowtype;
 pers foreverlink_private.personalizations%rowtype;
 pay foreverlink_private.payments%rowtype;
 v_now timestamptz:=clock_timestamp();
 v_mode text:=p_payload->>'_mode';
 v_key text:=p_payload->>'_key_id';
 v_account text:=p_payload->>'_account_id';
 v_code text:=upper(btrim(p_payload->>'code'));
 v_actor_verified boolean;
 v_active boolean;
 v_base bigint;
 v_total bigint;
 v_limit integer;
 v_discount integer;
 v_state text;
 v_attempts jsonb;
 v_link text:=p_payload->>'provider_link_id';
 v_order_ref text:=p_payload->>'provider_order_id';
 v_payment_ref text:=p_payload->>'provider_payment_id';
begin
 if p_action is null or jsonb_typeof(p_payload) is distinct from 'object' then
   raise exception using errcode='P0001',message='Invalid coupon request.';
 end if;
 select exists(select 1 from auth.users u where u.id=p_actor and u.email is not null
   and u.email_confirmed_at is not null and not coalesce(u.is_anonymous,false)) into v_actor_verified;

 if p_action in ('admin.coupons.list','admin.coupons.create','admin.coupons.set_active') then
   if not v_actor_verified or not exists(select 1 from foreverlink_private.admin_users where user_id=p_actor and enabled) then
     raise exception using errcode='P0001',message='Administrator access is required.';
   end if;
   if p_action='admin.coupons.list' then
     return jsonb_build_object('coupons',coalesce((
       select jsonb_agg(to_jsonb(entry) order by entry.code) from (
         select c.id,c.code,c.product_id,p.title as product_title,c.discount_bps,c.redemption_limit,c.active,
           count(*) filter(where a.status='redeemed') as completed,count(*) filter(where a.status='reserved') as pending,
           c.redemption_limit-count(*) filter(where a.status in ('reserved','redeemed')) as available,
           count(*) filter(where a.attention_at is not null or a.setup_state='mismatch') as needs_attention
         from foreverlink_private.coupons c
         left join foreverlink_private.products p on p.id=c.product_id
         left join foreverlink_private.coupon_attempts a on a.coupon_id=c.id and a.provider_mode=coalesce(v_mode,'live')
         group by c.id,p.title
       ) entry),'[]'::jsonb),'attention',coalesce((
       select jsonb_agg(to_jsonb(issue) order by issue.detected_at desc) from (
         select a.id,c.code,o.reference as order_reference,a.provider_link_id,
           coalesce(a.late_provider_payment_id,a.mismatch_provider_payment_id) as provider_payment_id,
           coalesce(a.attention_at,a.mismatch_at) as detected_at,
           case when a.attention_at is not null then 'late_capture' else 'mismatch' end as kind
         from foreverlink_private.coupon_attempts a join foreverlink_private.coupons c on c.id=a.coupon_id
         join foreverlink_private.orders o on o.id=a.order_id
         where (a.attention_at is not null or a.setup_state='mismatch') and a.provider_mode=coalesce(v_mode,'live')
         order by detected_at desc limit 100
       ) issue),'[]'::jsonb));
   elsif p_action='admin.coupons.create' then
     if coalesce(v_code,'') !~ '^[A-Z0-9][A-Z0-9_-]{0,39}$'
       or coalesce(p_payload->>'discount_bps','') !~ '^[0-9]{1,5}$'
       or coalesce(p_payload->>'redemption_limit','') !~ '^[0-9]{1,10}$'
       or (p_payload->>'redemption_limit')::bigint not between 1 and 2147483647 then
       raise exception using errcode='P0001',message='Enter a valid code, discount, and redemption limit.';
     end if;
     v_discount:=(p_payload->>'discount_bps')::integer;
     v_limit:=(p_payload->>'redemption_limit')::integer;
     if v_discount not between 1 and 10000 then raise exception using errcode='P0001',message='Enter a discount from 0.01% to 100%.'; end if;
     if p_payload->>'product_id' is not null and not exists(select 1 from foreverlink_private.products p
       where p.id=p_payload->>'product_id' and foreverlink_private.coupon_product(p)) then
       raise exception using errcode='P0001',message='Select a published paid gift.';
     end if;
     insert into foreverlink_private.coupons(code,product_id,discount_bps,redemption_limit)
     values(v_code,p_payload->>'product_id',v_discount,v_limit) on conflict(code) do nothing returning * into c;
     if c.id is null then raise exception using errcode='P0001',message='This coupon code already exists.'; end if;
   else
     if jsonb_typeof(p_payload->'active') is distinct from 'boolean' then
       raise exception using errcode='P0001',message='Choose whether this coupon is active.';
     end if;
     v_active:=(p_payload->>'active')::boolean;
     update foreverlink_private.coupons set active=v_active where id=(p_payload->>'coupon_id')::uuid returning * into c;
     if c.id is null then raise exception using errcode='P0001',message='Coupon not found.'; end if;
   end if;
   insert into foreverlink_private.admin_activity(actor_id,action,target_id,details)
   values(p_actor,p_action,c.id::text,jsonb_build_object('code',c.code,'active',c.active));
   return jsonb_build_object('coupon_id',c.id);
 end if;

 if p_action in ('coupons.quote','coupons.start','coupons.status') then
   if not v_actor_verified then raise exception using errcode='P0001',message='Sign in with a verified account to use a coupon.'; end if;
   if p_action<>'coupons.status' and coalesce(v_mode,'') not in ('live','test') then
     raise exception using errcode='P0001',message='Coupon checkout is unavailable.';
   end if;
   if p_action<>'coupons.quote' or p_payload?'order_id' then
     if p_action='coupons.start' then
       select * into o from foreverlink_private.orders where id=(p_payload->>'order_id')::uuid for update;
     else
       select * into o from foreverlink_private.orders where id=(p_payload->>'order_id')::uuid;
     end if;
     if o.id is null or o.source<>'standard' or o.kind<>'paid' or o.purchaser_id is distinct from p_actor then
       raise exception using errcode='P0001',message='Order not found or access denied.';
     end if;
     select * into a from foreverlink_private.coupon_attempts
     where order_id=o.id order by (status in ('reserved','redeemed')) desc,created_at desc,id desc limit 1;
     if p_action='coupons.status' then
       -- A status poll can trigger merchant API reads. Lease that work once per
       -- attempt so concurrent customer tabs share the last saved result.
       if a.status='reserved' or (a.status='released' and a.provider_link_id is not null
          and a.attention_at is null and a.released_at+interval '4 days'>v_now) then
         update foreverlink_private.coupon_attempts set customer_check_after=v_now+interval '15 seconds'
         where id=a.id and status=a.status and customer_check_after<=v_now returning * into leased_attempt;
         if leased_attempt.id is not null then
           return foreverlink_private.coupon_checkout_state(leased_attempt)||'{"refresh":true}'::jsonb;
         end if;
       end if;
       return foreverlink_private.coupon_checkout_state(a);
     end if;
     if a.status in ('reserved','redeemed') then
       select * into c from foreverlink_private.coupons where id=a.coupon_id;
       if p_action='coupons.start' and c.code=v_code and a.provider_mode=v_mode
         and a.amount_minor=(p_payload->>'amount_minor')::bigint and a.original_amount_minor=(p_payload->>'original_amount_minor')::bigint then
         return foreverlink_private.coupon_checkout_state(a);
       end if;
       raise exception using errcode='P0001',message='This order already has a coupon checkout. Check its status to continue.';
     end if;
     if o.paid_at is not null or o.released_at is not null or o.content_deleted_at is not null or o.content_cleanup_started_at is not null
       or o.status in ('CANCELLED','CANCELLATION_PENDING') or (o.payment_mode='test' and v_mode='live')
       or exists(select 1 from foreverlink_private.payments where order_id=o.id and purpose='purchase')
       or exists(select 1 from foreverlink_private.coupon_attempts where order_id=o.id and attention_at is not null) then
       raise exception using errcode='P0001',message='This order cannot start a coupon checkout.';
     end if;
     select * into product from foreverlink_private.products where id=o.product_id;
     v_base:=o.amount_minor;
   else
     select * into product from foreverlink_private.products where id=p_payload->>'product_id';
     v_base:=product.price_minor;
   end if;
   if not coalesce(foreverlink_private.coupon_product(product),false)
     or (o.id is not null and (o.template_version<>2 or o.currency<>'INR' or o.template_key is distinct from product.template_key)) then
     raise exception using errcode='P0001',message='This gift is unavailable for coupon checkout.';
   end if;
   if p_action='coupons.start' then
     select * into pers from foreverlink_private.personalizations where order_id=o.id for update;
     if pers.locked_at is null or o.fulfilment_status<>'submitted'
       or (nullif(o.operational_delivery->>'email','') is null and nullif(o.operational_delivery->>'whatsapp','') is null) then
       raise exception using errcode='P0001',message='Finalise personalization and delivery before confirming your coupon.';
     end if;
     perform foreverlink_private.validate_personalization(o.id,pers.data,pers.schema_version,true);
     if not exists(select 1 from foreverlink_private.template_releases r
       where r.template_key=o.template_key and r.template_version=o.template_version and r.enabled) then
       raise exception using errcode='P0001',message='This gift is temporarily unavailable.';
     end if;
     select * into c from foreverlink_private.coupons where code=v_code for update;
   else
     select * into c from foreverlink_private.coupons where code=v_code;
   end if;
   if c.id is null or not c.active or (c.product_id is not null and c.product_id<>product.id) then
     raise exception using errcode='P0001',message='This coupon is unavailable for this gift.';
   end if;
   if exists(select 1 from foreverlink_private.coupon_attempts where coupon_id=c.id and provider_mode=v_mode
     and purchaser_id=p_actor and status in ('reserved','redeemed')) then
     raise exception using errcode='P0001',message='Your account already has a checkout or redemption for this coupon.';
   end if;
   if (select count(*) from foreverlink_private.coupon_attempts where coupon_id=c.id and provider_mode=v_mode
     and status in ('reserved','redeemed'))>=c.redemption_limit then
     raise exception using errcode='P0001',message='No uses are currently available for this coupon.';
   end if;
   -- Round the discount down to whole paise. Only an explicit 100% can be free.
   v_total:=v_base-(v_base*c.discount_bps/10000);
   if v_total between 1 and 99 then
     raise exception using errcode='P0001',message='This discount leaves less than the ₹1 minimum payment.';
   end if;
   if v_total=0 and v_mode<>'live' then
     raise exception using errcode='P0001',message='A 100% coupon cannot confirm a gift in test mode.';
   end if;
   if p_action='coupons.quote' then return jsonb_build_object('coupon',foreverlink_private.coupon_breakdown(c,v_base,v_total)); end if;
   if v_total is distinct from (p_payload->>'amount_minor')::bigint or v_base is distinct from (p_payload->>'original_amount_minor')::bigint then
     raise exception using errcode='P0001',message='The gift price or discount changed. Review the new total before continuing.';
   end if;
   if v_total=0 then
     insert into foreverlink_private.coupon_attempts(coupon_id,order_id,purchaser_id,original_amount_minor,amount_minor,provider_mode,status,setup_state,redeemed_at)
     values(c.id,o.id,p_actor,v_base,0,'live','redeemed','closed',v_now) returning * into a;
     update foreverlink_private.orders set coupon_confirmed_at=v_now,status='ACCEPTED' where id=o.id;
     perform foreverlink_private.queue_coupon_gift(o.id);
     return foreverlink_private.coupon_checkout_state(a);
   end if;
   if coalesce(v_key,'') !~ ('^rzp_'||v_mode||'_[A-Za-z0-9]{1,120}$') or coalesce(v_account,'') !~ '^acc_[A-Za-z0-9]{1,120}$' then
     raise exception using errcode='P0001',message='Coupon payments are unavailable.';
   end if;
   if v_mode='test' and o.payment_mode<>'test' then update foreverlink_private.orders set payment_mode='test' where id=o.id; end if;
   insert into foreverlink_private.coupon_attempts(coupon_id,order_id,purchaser_id,original_amount_minor,amount_minor,provider_mode,
     provider_key_id,provider_account_id,status,setup_state,setup_claim,expires_at,next_check_at)
   values(c.id,o.id,p_actor,v_base,v_total,v_mode,v_key,v_account,'reserved','creating',gen_random_uuid(),
     date_trunc('second',v_now)+interval '30 minutes',v_now+interval '90 seconds') returning * into a;
   return foreverlink_private.coupon_checkout_state(a)||jsonb_build_object('claim_token',a.setup_claim);
 end if;

 if p_actor is not null or coalesce(v_mode,'') not in ('live','test') then
   raise exception using errcode='P0001',message='Internal coupon access required.';
 end if;
 if p_action='coupons.due' then
   -- Lease each candidate briefly so worker invocations do not all fetch it.
   with candidates as (
     select id from foreverlink_private.coupon_attempts
     where provider_mode=v_mode and next_check_at<=v_now
     order by next_check_at,id limit least(20,greatest(1,coalesce((p_payload->>'limit')::integer,5))) for update skip locked
   ), leased as (
     update foreverlink_private.coupon_attempts a set next_check_at=v_now+interval '2 minutes'
     from candidates where a.id=candidates.id returning a.*
   )
   select coalesce(jsonb_agg(foreverlink_private.coupon_checkout_state(leased)->'attempt'),'[]'::jsonb)
   into v_attempts from leased;
   return jsonb_build_object('attempts',v_attempts);
 elsif p_action='coupons.find' then
   select * into a from foreverlink_private.coupon_attempts where provider_mode=v_mode and
      ((p_payload->>'provider_reference' is null and provider_link_id=v_link) or
       (provider_reference=p_payload->>'provider_reference' and (v_link is null or provider_link_id is null or provider_link_id=v_link)));
   return jsonb_build_object('attempt',foreverlink_private.coupon_checkout_state(a)->'attempt');
 end if;

 select * into a from foreverlink_private.coupon_attempts where id=(p_payload->>'attempt_id')::uuid;
 if a.id is null or a.provider_mode is distinct from v_mode then
   raise exception using errcode='P0001',message='Coupon payment attempt not found.';
 end if;
 -- Match ordinary payment and cancellation lock order: order first, coupon next.
 select * into o from foreverlink_private.orders where id=a.order_id for update;
 select * into c from foreverlink_private.coupons where id=a.coupon_id for update;
 select * into a from foreverlink_private.coupon_attempts where id=a.id for update;
 if a.amount_minor=0 then raise exception using errcode='P0001',message='This coupon has no provider payment.'; end if;
 if (v_key is not null and a.provider_key_id is distinct from v_key)
   or (v_account is not null and a.provider_account_id is distinct from v_account) then
   raise exception using errcode='P0001',message='Coupon payment merchant binding does not match.';
 end if;
 if v_order_ref is not null and (v_order_ref !~ '^order_[A-Za-z0-9]{1,80}$'
    or (a.provider_order_id is not null and a.provider_order_id<>v_order_ref)) then
   raise exception using errcode='P0001',message='Coupon payment order binding does not match.';
 end if;

 if p_action='coupons.attach' then
   if coalesce(v_link,'') !~ '^plink_[A-Za-z0-9]{1,80}$'
     or coalesce(p_payload->>'checkout_url','') !~ '^https://rzp\.io/[A-Za-z0-9/_-]{1,180}$'
     or (a.provider_link_id is not null and (a.provider_link_id<>v_link or a.checkout_url is distinct from p_payload->>'checkout_url'))
     or (p_payload?'claim_token' and a.setup_claim is distinct from (p_payload->>'claim_token')::uuid) then
     raise exception using errcode='P0001',message='Invalid coupon payment link binding.';
   end if;
   if a.provider_link_id is null then
     update foreverlink_private.coupon_attempts set provider_link_id=v_link,checkout_url=p_payload->>'checkout_url',
       provider_order_id=coalesce(v_order_ref,provider_order_id),
       setup_state=case when a.status='reserved' then 'ready' else a.setup_state end,
       next_check_at=case when a.status='reserved' then a.expires_at
         when a.status='released' then greatest(v_now,a.released_at+interval '4 days') end
     where id=a.id returning * into a;
   end if;
 elsif p_action='coupons.setup_failed' then
   if a.setup_claim is distinct from (p_payload->>'claim_token')::uuid or jsonb_typeof(p_payload->'ambiguous') is distinct from 'boolean' then
     raise exception using errcode='P0001',message='Invalid coupon payment setup outcome.';
   end if;
   if a.status='reserved' and a.provider_link_id is null then
     v_active:=(p_payload->>'ambiguous')::boolean;
     update foreverlink_private.coupon_attempts set status=case when v_active then 'reserved' else 'released' end,
       setup_state=case when v_active then 'unknown' else 'closed' end,
       released_at=case when not v_active then v_now end,
       next_check_at=case when v_active then v_now end where id=a.id returning * into a;
   end if;
 elsif p_action='coupons.reconcile' then
   v_state:=p_payload->>'provider_status';
   if v_state='not_created' then
     if a.provider_link_id is not null or a.expires_at>v_now then
       raise exception using errcode='P0001',message='Coupon payment setup is still unresolved.';
     end if;
   elsif v_link is null or a.provider_link_id is distinct from v_link then
     raise exception using errcode='P0001',message='Coupon payment link does not match.';
   end if;
   if a.provider_order_id is null and v_order_ref is not null then
     update foreverlink_private.coupon_attempts set provider_order_id=v_order_ref where id=a.id returning * into a;
   end if;
   if v_state='captured' then
     if a.provider_key_id is distinct from v_key or a.provider_account_id is distinct from v_account
       or (p_payload->>'provider_amount_minor')::bigint is distinct from a.amount_minor
       or p_payload->>'provider_currency' is distinct from o.currency
       or coalesce(v_order_ref,'') !~ '^order_[A-Za-z0-9]{1,80}$' or coalesce(v_payment_ref,'') !~ '^pay_[A-Za-z0-9]{1,80}$'
       or coalesce(p_payload->>'event_id','') !~ '^coupon:[A-Za-z0-9:_-]{1,180}$' then
       raise exception using errcode='P0001',message='Captured evidence does not match the coupon checkout.';
     end if;
     if a.status='released' then
       if a.late_provider_payment_id is not null and a.late_provider_payment_id<>v_payment_ref then
         raise exception using errcode='P0001',message='Conflicting late coupon payment requires reconciliation.';
       end if;
       update foreverlink_private.coupon_attempts set late_provider_payment_id=v_payment_ref,attention_at=coalesce(attention_at,v_now),next_check_at=null
       where id=a.id returning * into a;
     elsif a.status='redeemed' then
       if not exists(select 1 from foreverlink_private.payments where id=a.payment_id and provider_order_id=v_order_ref
         and provider_payment_id=v_payment_ref) then
         raise exception using errcode='P0001',message='Conflicting coupon payment requires reconciliation.';
       end if;
     else
       if o.payment_mode is distinct from v_mode or o.purchaser_id is distinct from a.purchaser_id or o.amount_minor is distinct from a.original_amount_minor
         or o.paid_at is not null or o.released_at is not null or o.status in ('CANCELLED','CANCELLATION_PENDING') then
         raise exception using errcode='P0001',message='Coupon payment does not match the current order.';
       end if;
       insert into foreverlink_private.payments(order_id,payer_id,purpose,amount_minor,currency,status,provider_order_id,provider_payment_id,
          paid_at,provider_mode,provider_key_id,provider_account_id)
       values(o.id,a.purchaser_id,'purchase',a.amount_minor,o.currency,'captured',v_order_ref,v_payment_ref,
          v_now,v_mode,v_key,v_account) returning * into pay;
       update foreverlink_private.payments set receipt_reference=case when v_mode='test' then 'TEST-'||pay.id::text
         else 'FL-R-'||upper(replace(pay.id::text,'-','')) end where id=pay.id;
       insert into foreverlink_private.provider_events(provider_event_id,event_type,payment_id,facts)
       values(p_payload->>'event_id','razorpay.coupon.captured',pay.id,jsonb_build_object('provider_order_id',v_order_ref,
         'provider_payment_id',v_payment_ref,'provider_link_id',v_link,'amount_minor',a.amount_minor,'currency',o.currency,
         'provider_mode',v_mode,'provider_account_id',v_account,'status','captured'));
       update foreverlink_private.coupon_attempts set status='redeemed',setup_state='closed',payment_id=pay.id,
         redeemed_at=v_now,provider_order_id=v_order_ref,next_check_at=null where id=a.id returning * into a;
       if v_mode='live' then
         update foreverlink_private.orders set paid_at=v_now,status='PAID' where id=o.id;
         perform foreverlink_private.queue_coupon_gift(o.id);
         insert into foreverlink_private.jobs(kind,order_id,dedupe_key,payload,status,available_at)
         values('notification.payment_confirmed',o.id,'payment-confirmed:'||pay.id,
           jsonb_build_object('payment_id',pay.id,'order_id',o.id,'channel','email'),'pending',v_now) on conflict(dedupe_key) do nothing;
       end if;
     end if;
   elsif v_state in ('expired','cancelled','not_created') then
     if v_state='expired' and a.expires_at>v_now then
       raise exception using errcode='P0001',message='Coupon payment window is still open.';
     end if;
     if a.status='reserved' then
       update foreverlink_private.coupon_attempts set status='released',setup_state='closed',released_at=v_now,
         next_check_at=case when provider_link_id is not null then v_now+interval '4 days' end where id=a.id returning * into a;
     elsif a.status='released' and a.released_at+interval '4 days'<=v_now then
       update foreverlink_private.coupon_attempts set next_check_at=null where id=a.id returning * into a;
     end if;
   elsif v_state in ('created','pending','mismatch') then
     if a.status='reserved' then
       update foreverlink_private.coupon_attempts set setup_state=case v_state when 'created' then 'ready' else v_state end,
         mismatch_at=case when v_state='mismatch' then coalesce(mismatch_at,v_now) end,
         mismatch_provider_payment_id=case when v_state='mismatch'
           then coalesce(case when v_payment_ref ~ '^pay_[A-Za-z0-9]{1,80}$' then v_payment_ref end,mismatch_provider_payment_id) end,
         next_check_at=case when v_state='created' and expires_at>v_now then expires_at else v_now+interval '5 minutes' end
       where id=a.id returning * into a;
     elsif a.status='released' and a.next_check_at is not null and a.released_at+interval '4 days'<=v_now then
       update foreverlink_private.coupon_attempts set next_check_at=v_now+interval '1 hour' where id=a.id returning * into a;
     end if;
   else
     raise exception using errcode='P0001',message='Unknown coupon payment outcome.';
   end if;
 else
   raise exception using errcode='P0001',message='Unknown coupon action.';
 end if;
 return foreverlink_private.coupon_checkout_state(a);
end $$;

revoke all on function public.fl_coupon(text,uuid,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.fl_coupon(text,uuid,jsonb) to service_role;
revoke all on function foreverlink_private.coupon_product(foreverlink_private.products),
 foreverlink_private.coupon_breakdown(foreverlink_private.coupons,bigint,bigint),
 foreverlink_private.coupon_checkout_state(foreverlink_private.coupon_attempts),
 foreverlink_private.has_gift_settlement(foreverlink_private.orders),
 foreverlink_private.queue_coupon_gift(uuid) from public,anon,authenticated,service_role;

-- The two checkout rails lock the same order. A coupon reservation prevents
-- full-price checkout and draft cancellation until its provider outcome settles.
alter function public.fl_payment(text,uuid,jsonb) rename to fl_payment_before_coupons;
revoke all on function public.fl_payment_before_coupons(text,uuid,jsonb) from public,anon,authenticated,service_role;
create function public.fl_payment(p_action text,p_actor uuid default null,p_payload jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
declare o foreverlink_private.orders%rowtype;
begin
 if p_action in ('payment.begin','payment.read') then
   select * into o from foreverlink_private.orders where id=(p_payload->>'order_id')::uuid for update;
   if p_actor=o.purchaser_id and exists(select 1 from foreverlink_private.coupon_attempts
      where order_id=o.id and (status in ('reserved','redeemed') or attention_at is not null)) then
     raise exception using errcode='P0001',message='Use the coupon checkout status for this order.';
   end if;
 elsif p_action in ('payment.lookup','payment.event') and p_actor is null and exists(
    select 1 from foreverlink_private.coupon_attempts where provider_order_id=p_payload->>'provider_order_id') then
   return jsonb_build_object('ignored',true);
 end if;
 return public.fl_payment_before_coupons(p_action,p_actor,p_payload);
end $$;
revoke all on function public.fl_payment(text,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.fl_payment(text,uuid,jsonb) to service_role;

alter function public.fl_production(text,uuid,jsonb) rename to fl_production_before_coupons;
revoke all on function public.fl_production_before_coupons(text,uuid,jsonb) from public,anon,authenticated,service_role;
create function public.fl_production(p_action text,p_actor uuid default null,p_payload jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
declare o foreverlink_private.orders%rowtype;
begin
 if p_action='orders.cancel' then
   select * into o from foreverlink_private.orders where id=(p_payload->>'order_id')::uuid for update;
   if p_actor=o.current_owner_id and exists(select 1 from foreverlink_private.coupon_attempts
      where order_id=o.id and (status in ('reserved','redeemed') or attention_at is not null)) then
     raise exception using errcode='P0001',message='Check your coupon checkout or contact support before cancelling this order.';
   end if;
 end if;
 return public.fl_production_before_coupons(p_action,p_actor,p_payload);
end $$;
revoke all on function public.fl_production(text,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.fl_production(text,uuid,jsonb) to service_role;

alter function foreverlink_private.order_projection(foreverlink_private.orders,uuid,boolean,boolean) rename to order_projection_before_coupons;
create function foreverlink_private.order_projection(p foreverlink_private.orders, actor uuid, is_admin boolean default false, checkout_access boolean default false)
returns jsonb language plpgsql volatile set search_path='' as $$
declare result jsonb; a foreverlink_private.coupon_attempts%rowtype; coupon_result jsonb;
begin
 result:=foreverlink_private.order_projection_before_coupons(p,actor,is_admin,checkout_access);
 if actor=p.purchaser_id or is_admin then
   select * into a from foreverlink_private.coupon_attempts where order_id=p.id
   order by (status in ('reserved','redeemed')) desc,created_at desc,id desc limit 1;
   if a.id is not null then
     coupon_result:=foreverlink_private.coupon_checkout_state(a);
     result:=result||jsonb_strip_nulls(jsonb_build_object('coupon',coupon_result->'coupon',
       'coupon_state',coupon_result->'state','coupon_expires_at',a.expires_at,'coupon_confirmed_at',p.coupon_confirmed_at));
   end if;
 end if;
 return result;
end $$;
revoke all on function foreverlink_private.order_projection_before_coupons(foreverlink_private.orders,uuid,boolean,boolean),
 foreverlink_private.order_projection(foreverlink_private.orders,uuid,boolean,boolean) from public,anon,authenticated,service_role;

-- Reuse each existing release, delivery and gift access gate, extending only
-- the monetary entitlement clause. Fail the migration if a gate has drifted.
do $patch$
declare item record; target regprocedure; definition text;
begin
 for item in select * from (values
   ('foreverlink_private.release_order_before_delivery_flow(uuid,uuid,text)',
    'foreverlink_private.release_order(uuid,uuid,text)',
    $old$exists(select 1 from foreverlink_private.payments where order_id=o.id and status='captured' and amount_minor=o.amount_minor and currency=o.currency and provider_payment_id is not null)$old$,
    'foreverlink_private.has_gift_settlement(o)'),
   ('public.fl_gift(text,uuid,jsonb)',
    'public.fl_gift(text,uuid,jsonb)',
    $old$exists(select 1 from foreverlink_private.payments where order_id=o.id and status='captured' and amount_minor=o.amount_minor and currency=o.currency and provider_payment_id is not null)$old$,
    'foreverlink_private.has_gift_settlement(o)'),
   ('foreverlink_private.hold_job_ready_before_delivery_flow(uuid)',
    'foreverlink_private.hold_job_ready(uuid)',
    $old$exists(select 1 from foreverlink_private.payments pay where pay.order_id=o.id and pay.status='captured' and pay.amount_minor=o.amount_minor and pay.currency=o.currency and pay.provider_payment_id is not null)$old$,
    'foreverlink_private.has_gift_settlement(o)'),
   ('foreverlink_private.gift_viewable(foreverlink_private.orders)',
    'foreverlink_private.gift_viewable(foreverlink_private.orders)',
    $old$exists(select 1 from foreverlink_private.payments pay where pay.order_id=p.id and pay.status='captured' and pay.provider_mode='live' and pay.provider_payment_id is not null and pay.amount_minor=p.amount_minor and pay.currency=p.currency)$old$,
    'foreverlink_private.has_gift_settlement(p)'),
   ('foreverlink_private.gift_flow_due(uuid,text)',
    null,
    $old$o.paid_at is not null and o.paid_at+$old$,
    $new$coalesce(o.paid_at,o.coupon_confirmed_at) is not null and coalesce(o.paid_at,o.coupon_confirmed_at)+$new$),
   ('foreverlink_private.schedule_gift_delivery_window()',
    null,
    $old$select paid_at into confirmed_at$old$,
    $new$select coalesce(paid_at,coupon_confirmed_at) into confirmed_at$new$)
 ) as changes(signature,fallback,original,replacement) loop
   target:=coalesce(to_regprocedure(item.signature),item.fallback::regprocedure);
   -- Installations without the staged delivery windows retain their current timing.
   if target is null then continue; end if;
   definition:=pg_get_functiondef(target);
   if (length(definition)-length(replace(definition,item.original,'')))/length(item.original)<>1 then
     raise exception 'Unexpected coupon settlement gate in %',target;
   end if;
   execute replace(definition,item.original,item.replacement);
 end loop;
end $patch$;
