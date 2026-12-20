-- LOCAL DEVELOPMENT ONLY. This is a synthetic provider boundary, not Razorpay.
-- Never copy into supabase/migrations or install in a hosted database.
-- Apply after seed.sql with the explicit disposable-session guard set.
begin;
do $$
begin
 if current_setting('foreverlink.local_development',true) is distinct from 'isolated-local-only'
 or not exists(select 1 from foreverlink_private.local_environment where singleton and enabled and marker='FOREVERLINK-ISOLATED-LOCAL-ONLY' and database_name=current_database() and runtime_origin='https://localhost') then
  raise exception 'Local capture installation requires the marked disposable local database.';
 end if;
end $$;

create table if not exists foreverlink_private.local_capture_confirmations (
 order_id uuid primary key references foreverlink_private.orders(id) on delete restrict,
 request_key text not null check(char_length(request_key) between 8 and 128),
 payment_id uuid not null unique references foreverlink_private.payments(id) on delete restrict,
 actor_id uuid not null references auth.users(id) on delete restrict,
 created_at timestamptz not null default clock_timestamp()
);
alter table foreverlink_private.local_capture_confirmations enable row level security;
revoke all on foreverlink_private.local_capture_confirmations from public,anon,authenticated,service_role;

create or replace function public.fl_local_capture(p_action text,p_actor uuid default null,p_payload jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
#variable_conflict use_column
declare
 o foreverlink_private.orders%rowtype; pers foreverlink_private.personalizations%rowtype;
 pay foreverlink_private.payments%rowtype; confirmation foreverlink_private.local_capture_confirmations%rowtype;
 request_key text; v_now timestamptz:=clock_timestamp(); v_ref text;
begin
 if not exists(select 1 from foreverlink_private.local_environment where singleton and enabled and marker='FOREVERLINK-ISOLATED-LOCAL-ONLY' and database_name=current_database() and runtime_origin='https://localhost') then
  raise exception using errcode='P0001',message='Synthetic capture is available only in the isolated local environment.';
 end if;
 if p_action='environment.check' then
  if p_actor is not null or p_payload is distinct from '{}'::jsonb then
   raise exception using errcode='P0001',message='Local environment inspection requires an empty internal request.';
  end if;
  return jsonb_build_object('local',true,'origin','https://localhost');
 end if;
 if p_action is distinct from 'payment.confirm' or jsonb_typeof(p_payload) is distinct from 'object'
 or p_payload-array['order_id','request_key']<>'{}'::jsonb
 or jsonb_typeof(p_payload->'order_id') is distinct from 'string'
 or jsonb_typeof(p_payload->'request_key') is distinct from 'string'
 or char_length(p_payload->>'request_key') not between 8 and 128 then
  raise exception using errcode='P0001',message='A local order and confirmation request key are required.';
 end if;
 request_key:=p_payload->>'request_key';
 select * into o from foreverlink_private.orders where id=(p_payload->>'order_id')::uuid for update;
 if not found or p_actor is null or o.purchaser_id is distinct from p_actor or o.current_owner_id is distinct from p_actor
 or not exists(select 1 from auth.users where id=p_actor and email is not null and email_confirmed_at is not null and not coalesce(is_anonymous,false)) then
  raise exception using errcode='P0001',message='Local order not found or access denied.';
 end if;
 if o.payment_mode<>'live' or o.source<>'standard' or o.kind<>'paid' or o.currency<>'INR' or o.amount_minor is null or o.amount_minor<=0
 or o.template_version<>2 or o.template_key not in ('hold-me-close','promises-i-made','warm-of-kiss','melody-secret','valentine-edition','night-sky-love','our-evening', 'miles-apart', 'missing-you-oclock', 'make-some-wishes', 'birthday-book', 'birthday-airmail', 'birthday-picnic', 'a-year-together', 'girlfriend-board-exam', 'boyfriend-board-exam', 'all-our-sundays', 'for-those-days', 'the-rose-i-kept', 'im-sorry-for-her', 'im-sorry-for-him')
 or o.content_deleted_at is not null or o.content_cleanup_started_at is not null or o.status in ('CANCELLED','CANCELLATION_PENDING') then
  raise exception using errcode='P0001',message='This order cannot receive a synthetic local capture. Test Mode orders cannot be converted.';
 end if;
 if not exists(select 1 from foreverlink_private.template_releases where template_key=o.template_key and template_version=o.template_version and enabled
  and origin='https://localhost' and base_url='https://localhost/templates/'||o.template_key||'/v2/' and release_identity='local-dev-'||o.template_key||'-v2') then
  raise exception using errcode='P0001',message='Synthetic capture requires the local template release.';
 end if;
 select * into pers from foreverlink_private.personalizations where order_id=o.id for update;
 if not found or pers.locked_at is null then raise exception using errcode='P0001',message='Lock reviewed personalization before local capture.'; end if;
 perform foreverlink_private.validate_personalization(o.id,pers.data,pers.schema_version,true);
 select * into confirmation from foreverlink_private.local_capture_confirmations where order_id=o.id;
 select * into pay from foreverlink_private.payments where order_id=o.id and purpose='purchase' for update;
 v_ref:='LOCAL-SIMULATED-'||o.id::text;
 if confirmation.order_id is not null then
  if confirmation.request_key is distinct from request_key or confirmation.actor_id is distinct from p_actor
  or pay.id is distinct from confirmation.payment_id or pay.status is distinct from 'captured' or pay.provider_mode is distinct from 'live'
  or pay.provider_payment_id is distinct from v_ref or pay.provider_order_id is distinct from v_ref
  or pay.amount_minor is distinct from o.amount_minor or pay.currency is distinct from o.currency then
   raise exception using errcode='P0001',message='Local confirmation conflicts with the original simulated capture.';
  end if;
  return jsonb_build_object('simulated',true,'payment',foreverlink_private.payment_projection(pay),'order',foreverlink_private.order_projection(o,p_actor));
 end if;
 if pay.id is not null or exists(select 1 from foreverlink_private.payments where order_id=o.id) or o.paid_at is not null or o.released_at is not null or o.fulfilment_status<>'submitted' then
  raise exception using errcode='P0001',message='Local capture requires an unpaid locked order without an existing provider payment.';
 end if;
 -- "live" here selects the existing entitlement logic ONLY inside this marked,
 -- physically isolated database. All provider evidence is visibly simulated.
 -- The production Test Mode ledger and its immutable guard remain untouched.
 insert into foreverlink_private.payments(order_id,payer_id,purpose,amount_minor,currency,status,provider_order_id,provider_payment_id,paid_at,receipt_reference,provider_mode,provider_key_id,provider_account_id)
 values(o.id,p_actor,'purchase',o.amount_minor,o.currency,'captured',v_ref,v_ref,v_now,v_ref,'live','LOCAL-SIMULATED','LOCAL-SIMULATED') returning * into pay;
 insert into foreverlink_private.provider_events(provider_event_id,event_type,payment_id,facts)
 values('LOCAL-SIMULATED-CAPTURE-'||o.id::text,'local.simulated.capture',pay.id,jsonb_build_object('simulated',true,'local_only',true,'order_id',o.id,'amount_minor',o.amount_minor,'currency',o.currency,'request_key',request_key,'provider_reference',v_ref));
 insert into foreverlink_private.local_capture_confirmations(order_id,request_key,payment_id,actor_id) values(o.id,request_key,pay.id,p_actor);
 update foreverlink_private.orders set paid_at=v_now,status='PAID' where id=o.id returning * into o;
 -- fl_wake_paid_gift has already inserted/woken artifact.fulfil on capture.
 -- The receipt destination is bound by the existing purchaser-email trigger.
 insert into foreverlink_private.jobs(kind,order_id,dedupe_key,payload,status)
 values('notification.payment_confirmed',o.id,'local-payment-confirmed:'||pay.id,jsonb_build_object('channel','email','payment_id',pay.id),'pending');
 insert into foreverlink_private.admin_activity(actor_id,action,target_id,details)
 values(p_actor,'local.simulated.payment.capture',o.id::text,jsonb_build_object('simulated',true,'payment_id',pay.id,'request_key',request_key,'receipt_reference',v_ref));
 return jsonb_build_object('simulated',true,'payment',foreverlink_private.payment_projection(pay),'order',foreverlink_private.order_projection(o,p_actor));
exception when invalid_text_representation then
 raise exception using errcode='P0001',message='Invalid local capture identifiers.';
end $$;
revoke all on function public.fl_local_capture(text,uuid,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.fl_local_capture(text,uuid,jsonb) to service_role;
comment on function public.fl_local_capture(text,uuid,jsonb) is 'LOCAL DEVELOPMENT ONLY: simulated payment capture for a marked disposable database. Never deploy. Not Razorpay verification.';
notify pgrst,'reload schema';
commit;
