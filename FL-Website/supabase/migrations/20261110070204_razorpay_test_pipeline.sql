-- Razorpay Test Mode in the existing project: capture is a test ledger fact,
-- never production payment, fulfillment, delivery, notification or hosting.
alter table foreverlink_private.orders add column payment_mode text not null default 'live' check(payment_mode in ('live','test'));
alter table foreverlink_private.orders add constraint fl_test_order_no_entitlement check(payment_mode<>'test' or (paid_at is null and ready_at is null and released_at is null and delivered_at is null and expires_at is null));
alter table foreverlink_private.payments
 add column provider_mode text not null default 'live' check(provider_mode in ('live','test')),
 add column provider_key_id text,
 add column provider_account_id text,
 add column setup_state text not null default 'ready' check(setup_state in ('creating','ready','unknown','failed')),
 add column setup_claim uuid,
 add column setup_lease_until timestamptz,
 add column updated_at timestamptz not null default now(),
 add constraint fl_test_provider_binding check(provider_mode<>'test' or (provider_key_id like 'rzp_test_%' and provider_account_id is not null));

create function foreverlink_private.guard_test_order() returns trigger language plpgsql set search_path='' as $$
begin
 if old.payment_mode='test' and new.payment_mode<>'test' then raise exception using errcode='P0001',message='A test order cannot become a real paid order. Start a new order for live checkout.'; end if;
 return new;
end $$;
create trigger fl_test_order_immutable before update of payment_mode on foreverlink_private.orders for each row execute function foreverlink_private.guard_test_order();
revoke all on function foreverlink_private.guard_test_order() from public,anon,authenticated,service_role;

-- Keep existing projections and permissions while adding sanitized payment facts.
alter function foreverlink_private.order_projection(foreverlink_private.orders,uuid,boolean,boolean) rename to order_projection_before_payments;
create function foreverlink_private.order_projection(p foreverlink_private.orders,actor uuid,is_admin boolean default false,checkout_access boolean default false) returns jsonb language sql stable set search_path='' as $$
 select foreverlink_private.order_projection_before_payments(p,actor,is_admin,checkout_access)
 ||jsonb_build_object('payment_mode',p.payment_mode)
 ||case when p.purchaser_id=actor or is_admin then jsonb_build_object('delivery',p.operational_delivery) else '{}'::jsonb end;
$$;
create or replace function foreverlink_private.payment_projection(p foreverlink_private.payments) returns jsonb language sql stable set search_path='' as $$
 select jsonb_build_object('id',p.id,'order_id',p.order_id,'amount_minor',p.amount_minor,'currency',p.currency,'status',p.status,'purpose',p.purpose,'created_at',p.created_at,'updated_at',p.updated_at,'paid_at',p.paid_at,'captured_at',p.paid_at,'receipt_reference',p.receipt_reference,'provider_order_id',p.provider_order_id,'provider_payment_id',p.provider_payment_id,'provider_mode',p.provider_mode,'setup_state',p.setup_state);
$$;
revoke all on function foreverlink_private.order_projection_before_payments(foreverlink_private.orders,uuid,boolean,boolean),foreverlink_private.order_projection(foreverlink_private.orders,uuid,boolean,boolean),foreverlink_private.payment_projection(foreverlink_private.payments) from public,anon,authenticated,service_role;

-- Defense in depth: every existing release/claim predicate excludes test money.
do $guard$
declare d text;
begin
 d:=pg_get_functiondef('foreverlink_private.release_order(uuid,uuid,text)'::regprocedure);
 d:=replace(d,'if o.kind=''paid'' and not exists','if o.payment_mode=''test'' then raise exception using errcode=''P0001'',message=''Test payments do not release real gifts.''; end if; if o.kind=''paid'' and not exists');
 execute d;
 d:=pg_get_functiondef('foreverlink_private.hold_job_ready(uuid)'::regprocedure);
 d:=replace(d,'where o.id=p_order','where o.payment_mode=''live'' and o.id=p_order');
 execute d;
 d:=pg_get_functiondef('public.fl_gift(text,uuid,jsonb)'::regprocedure);
 d:=replace(d,'can_release:=(o.kind=''paid''','can_release:=(o.payment_mode=''live'' and o.kind=''paid''');
 execute d;
end $guard$;

create function public.fl_payment(p_action text,p_actor uuid default null,p_payload jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
#variable_conflict use_column
declare o foreverlink_private.orders%rowtype; p foreverlink_private.payments%rowtype; pers foreverlink_private.personalizations%rowtype;
 v_now timestamptz:=clock_timestamp(); claim uuid; v_status text; event_id text; payment_ref text; facts jsonb; existing jsonb;
 mode text:=p_payload->>'_mode'; key_id text:=p_payload->>'_key_id'; account_id text:=p_payload->>'_account_id';
begin
 if jsonb_typeof(p_payload) is distinct from 'object' or mode is distinct from 'test' or coalesce(key_id,'') !~ '^rzp_test_[A-Za-z0-9]+$' or coalesce(account_id,'') !~ '^acc_[A-Za-z0-9]+$' then raise exception using errcode='P0001',message='Razorpay Test Mode is not configured.'; end if;
 if p_action in ('payment.begin','payment.read') then
  select * into o from foreverlink_private.orders where id=(p_payload->>'order_id')::uuid for update;
  if not found or p_actor is null or o.purchaser_id is distinct from p_actor or not exists(select 1 from auth.users where id=p_actor and email is not null and email_confirmed_at is not null and not coalesce(is_anonymous,false)) then raise exception using errcode='P0001',message='Order not found or access denied.'; end if;
  if not foreverlink_private.consume_gift_attempt('payment:'||p_actor::text,60) then raise exception using errcode='P0001',message='Too many payment requests. Please wait before checking again.'; end if;
  select * into p from foreverlink_private.payments where order_id=o.id and purpose='purchase' for update;
  if found and (p.provider_mode is distinct from mode or p.provider_key_id is distinct from key_id or p.provider_account_id is distinct from account_id) then raise exception using errcode='P0001',message='This payment belongs to a different provider configuration. Contact support before retrying.'; end if;
  if p_action='payment.read' then return jsonb_build_object('payment',case when p.id is null then 'null'::jsonb else foreverlink_private.payment_projection(p) end); end if;
  if o.source<>'standard' or o.kind<>'paid' or o.currency<>'INR' or o.amount_minor is null or o.amount_minor<=0 or o.template_version<>2 or o.template_key not in ('melody-secret','valentine-edition','hold-me-close','promises-i-made','warm-of-kiss') or o.paid_at is not null or o.released_at is not null or o.content_deleted_at is not null or o.content_cleanup_started_at is not null or o.status in ('CANCELLED','CANCELLATION_PENDING') then raise exception using errcode='P0001',message='This order is not eligible for test checkout.'; end if;
  select * into pers from foreverlink_private.personalizations where order_id=o.id for update;
  if not found or pers.locked_at is null or o.fulfilment_status<>'submitted' or (nullif(o.operational_delivery->>'email','') is null and nullif(o.operational_delivery->>'whatsapp','') is null) then raise exception using errcode='P0001',message='Lock your reviewed personalization and delivery contact before paying.'; end if;
  perform foreverlink_private.validate_personalization(o.id,pers.data,pers.schema_version,true);
  if p.id is not null then
   if p.provider_order_id is not null then return jsonb_build_object('payment',foreverlink_private.payment_projection(p)); end if;
   if p.setup_state='creating' and p.setup_lease_until<=v_now then update foreverlink_private.payments set setup_state='unknown',updated_at=v_now where id=p.id returning * into p; end if;
   if p.setup_state<>'failed' then return jsonb_build_object('payment',foreverlink_private.payment_projection(p)); end if;
  end if;
  if o.payment_mode<>'test' then update foreverlink_private.orders set payment_mode='test' where id=o.id; end if;
  claim:=gen_random_uuid();
  if p.id is null then
   insert into foreverlink_private.payments(order_id,payer_id,purpose,amount_minor,currency,provider_mode,provider_key_id,provider_account_id,setup_state,setup_claim,setup_lease_until)
   values(o.id,p_actor,'purchase',o.amount_minor,o.currency,mode,key_id,account_id,'creating',claim,v_now+interval '90 seconds') returning * into p;
  else
   update foreverlink_private.payments set setup_state='creating',setup_claim=claim,setup_lease_until=v_now+interval '90 seconds',updated_at=v_now where id=p.id returning * into p;
  end if;
  return jsonb_build_object('payment',foreverlink_private.payment_projection(p),'claim_token',claim);
 elsif p_action in ('payment.attach','payment.setup_failed') then
  select * into p from foreverlink_private.payments where id=(p_payload->>'payment_id')::uuid;
  select * into o from foreverlink_private.orders where id=p.order_id for update;
  if o.id is null or p_actor is null or o.purchaser_id is distinct from p_actor then raise exception using errcode='P0001',message='Payment not found or access denied.'; end if;
  select * into p from foreverlink_private.payments where id=(p_payload->>'payment_id')::uuid for update;
  if p.provider_mode is distinct from mode or p.provider_key_id is distinct from key_id or p.provider_account_id is distinct from account_id or p.setup_claim is distinct from (p_payload->>'claim_token')::uuid then raise exception using errcode='P0001',message='Payment setup claim is invalid.'; end if;
  if p_action='payment.setup_failed' then
   if jsonb_typeof(p_payload->'ambiguous') is distinct from 'boolean' then raise exception using errcode='P0001',message='A payment setup outcome is required.'; end if;
   if p.provider_order_id is null and p.setup_state='creating' then update foreverlink_private.payments set setup_state=case when (p_payload->>'ambiguous')::boolean then 'unknown' else 'failed' end,updated_at=v_now where id=p.id returning * into p; end if;
  else
   if coalesce(p_payload->>'provider_order_id','') !~ '^order_[A-Za-z0-9]+$' or (p.provider_order_id is not null and p.provider_order_id is distinct from p_payload->>'provider_order_id') or (p.provider_order_id is null and p.setup_state not in ('creating','unknown')) then raise exception using errcode='P0001',message='Provider order association is invalid.'; end if;
   update foreverlink_private.payments set provider_order_id=p_payload->>'provider_order_id',setup_state='ready',setup_lease_until=null,updated_at=v_now where id=p.id returning * into p;
  end if;
  return jsonb_build_object('payment',foreverlink_private.payment_projection(p));
 elsif p_action in ('payment.lookup','payment.event') then
  if p_actor is not null then raise exception using errcode='P0001',message='Internal payment access required.'; end if;
  select * into p from foreverlink_private.payments where provider_order_id=p_payload->>'provider_order_id';
  if not found then return jsonb_build_object('ignored',true); end if;
  select * into o from foreverlink_private.orders where id=p.order_id for update;
  select * into p from foreverlink_private.payments where provider_order_id=p_payload->>'provider_order_id' for update;
  if p.provider_mode is distinct from mode or p.provider_key_id is distinct from key_id or p.provider_account_id is distinct from account_id or o.payment_mode<>'test' then raise exception using errcode='P0001',message='Provider payment binding does not match.'; end if;
  if p_action='payment.lookup' then return jsonb_build_object('payment',foreverlink_private.payment_projection(p)); end if;
  v_status:=p_payload->>'status'; event_id:=p_payload->>'provider_event_id'; payment_ref:=p_payload->>'provider_payment_id';
  if coalesce(event_id,'') !~ '^(webhook|verify|status):[A-Za-z0-9:_-]{1,200}$' or coalesce(payment_ref,'') !~ '^pay_[A-Za-z0-9]+$' or v_status not in ('authorized','failed','captured') or v_status is null or (p_payload->>'amount_minor')::bigint is distinct from p.amount_minor or p_payload->>'currency' is distinct from p.currency then raise exception using errcode='P0001',message='Payment evidence does not match the authoritative order.'; end if;
  facts:=jsonb_build_object('provider_order_id',p.provider_order_id,'provider_payment_id',payment_ref,'amount_minor',p.amount_minor,'currency',p.currency,'status',v_status,'provider_mode',mode,'provider_account_id',account_id);
  select e.facts into existing from foreverlink_private.provider_events e where provider_event_id=event_id;
  if found then
   if existing is distinct from facts then raise exception using errcode='P0001',message='Provider event identity conflict.'; end if;
   return jsonb_build_object('payment',foreverlink_private.payment_projection(p));
  end if;
  if p.status='captured' and v_status='captured' and p.provider_payment_id is distinct from payment_ref then raise exception using errcode='P0001',message='Captured payment conflict requires reconciliation.'; end if;
  insert into foreverlink_private.provider_events(provider_event_id,event_type,payment_id,facts) values(event_id,'razorpay.'||v_status,p.id,facts) on conflict(provider_event_id) do nothing;
  -- A different order may have won this event ID after our initial read.
  select e.facts into existing from foreverlink_private.provider_events e where provider_event_id=event_id;
  if existing is distinct from facts then raise exception using errcode='P0001',message='Provider event identity conflict.'; end if;
  if p.status<>'captured' then
   update foreverlink_private.payments set status=v_status,provider_payment_id=case when v_status='captured' then payment_ref else null end,paid_at=case when v_status='captured' then v_now else paid_at end,receipt_reference=case when v_status='captured' then 'TEST-'||id::text else receipt_reference end,updated_at=v_now where id=p.id returning * into p;
  end if;
  -- Deliberately no real paid_at/order status, jobs, release or delivery writes.
  return jsonb_build_object('payment',foreverlink_private.payment_projection(p));
 end if;
 raise exception using errcode='P0001',message='Unknown payment action.';
end $$;
revoke all on function public.fl_payment(text,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.fl_payment(text,uuid,jsonb) to service_role;
comment on function public.fl_payment(text,uuid,jsonb) is 'Service-only Razorpay Test Mode. Edge verifies provider signatures/evidence. Test capture never establishes a real paid entitlement.';
