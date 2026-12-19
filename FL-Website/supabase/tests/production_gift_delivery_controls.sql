-- Rollback-only: no network requests, real contacts or persistent fixtures.
begin;
create function pg_temp.assert_control(ok boolean,label text) returns void language plpgsql as $$ begin if ok is distinct from true then raise exception 'Assertion failed: %',label; end if; end $$;
-- Keep existing work out of this isolated claim test, then roll it all back.
update foreverlink_private.jobs set available_at=now()+interval '1 day',lease_until=now()+interval '1 day' where status in ('pending','running');
insert into auth.users(id,instance_id,aud,role,email,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,is_anonymous,created_at,updated_at)
values('f4960000-0000-4000-8000-000000000001','00000000-0000-0000-0000-000000000000','authenticated','authenticated','rollout-admission@example.invalid',now(),'{"provider":"email"}','{}',false,now(),now());
-- Gift-ready claims require an existing order whose delivery window is open.
with due_order as (
 insert into foreverlink_private.orders(product_id,product_title,template_key,template_version,kind,purchaser_id,current_owner_id,
  request_subject,request_key,amount_minor,currency,status,hosting_hours,fulfilment_status,ready_at,released_at,expires_at,retention_until)
 values('xxx3','Delivery fixture','hold-me-close',2,'free','f4960000-0000-4000-8000-000000000001','f4960000-0000-4000-8000-000000000001',
  'rollout-claim','rollout-claim',0,'INR','READY',24,'released',now(),now(),now()+interval '1 day',now()+interval '1 day')
 returning id
)
insert into foreverlink_private.jobs(order_id,kind,dedupe_key,payload,available_at)
 select id,'notification.gift_ready','rollout-control-'||channel,jsonb_build_object('channel',channel),now()-interval '1 hour'
 from due_order cross join (values ('email'),('whatsapp')) channels(channel);
insert into foreverlink_private.jobs(kind,dedupe_key,payload,available_at) values
 ('notification.custom_release','rollout-control-legacy-whatsapp','{"channel":"whatsapp"}',now()-interval '1 hour'),
 ('content.delete','rollout-control-cleanup','{}',now());
do $$
declare r jsonb;
begin
 r:=public.fl_production('jobs.claim',null,'{"limit":5}');
 perform pg_temp.assert_control(jsonb_array_length(r->'jobs')=1 and r->'jobs'->0->>'kind'='content.delete','default-off dispatch does not starve cleanup');
 perform pg_temp.assert_control((select bool_and(attempts=0 and status='pending') from foreverlink_private.jobs where dedupe_key in ('rollout-control-email','rollout-control-whatsapp')),'paused notification attempts are untouched');
 r:=public.fl_production('jobs.claim',null,'{"limit":5,"_notification_channels":["email"]}');
 perform pg_temp.assert_control(jsonb_array_length(r->'jobs')=1 and r->'jobs'->0->'payload'->>'channel'='email','email-first claims only email');
 perform pg_temp.assert_control((select attempts=0 and status='pending' from foreverlink_private.jobs where dedupe_key='rollout-control-whatsapp'),'WhatsApp remains queued');
 r:=public.fl_production('jobs.claim',null,'{"limit":5,"_notification_channels":["whatsapp"]}');
 perform pg_temp.assert_control(jsonb_array_length(r->'jobs')=1 and r->'jobs'->0->'payload'->>'channel'='whatsapp','WhatsApp requires explicit internal opt-in');
 perform pg_temp.assert_control((select attempts=0 and status='pending' from foreverlink_private.jobs where dedupe_key='rollout-control-legacy-whatsapp'),'manual admission never wakes legacy WhatsApp API notices');
 begin perform public.fl_production('jobs.claim',gen_random_uuid(),'{"_notification_channels":["email"]}'); raise exception 'Claim actor was accepted'; exception when sqlstate 'P0001' then if sqlerrm='Claim actor was accepted' then raise; end if; end;
 update foreverlink_private.settings set registered_free_enabled=false;
 r:=public.fl_production('catalog.list');
 perform pg_temp.assert_control(r->'capabilities'->>'free_claims_enabled'='false','catalogue uses actual free setting');
 perform pg_temp.assert_control(jsonb_typeof(r->'capabilities'->'artifacts_enabled')='boolean','catalogue reports template readiness');
 perform pg_temp.assert_control(not has_function_privilege('anon','public.fl_production(text,uuid,jsonb)','EXECUTE') and not has_function_privilege('authenticated','public.fl_production(text,uuid,jsonb)','EXECUTE'),'no browser worker grants');
 perform pg_temp.assert_control(not has_function_privilege('service_role','public.fl_production_before_delivery_controls(text,uuid,jsonb)','EXECUTE'),'service cannot bypass channel gate');
end $$;
update foreverlink_private.products set kind='free',price_minor=0,published=true where id='xxx3';
update foreverlink_private.settings set registered_free_enabled=false;
do $$
declare r jsonb; oid uuid; buyer uuid:='f4960000-0000-4000-8000-000000000001';
begin
 r:=public.fl_production('orders.draft',buyer,'{"product_id":"xxx3","request_key":"rollout-admission-draft","delivery":{"email":"rollout@example.invalid"}}');
 oid:=(r->'order'->>'id')::uuid;
 begin
  perform public.fl_production('personalizations.lock',buyer,jsonb_build_object('order_id',oid));
  raise exception 'Disabled free admission was accepted';
 exception when sqlstate 'P0001' then
  perform pg_temp.assert_control(sqlerrm='Free gift claims are temporarily unavailable. Your draft is saved.','new free admission is authoritatively closed');
 end;
 perform pg_temp.assert_control(not exists(select 1 from foreverlink_private.free_reservations where order_id=oid),'disabled claim spends no allowance');
 -- An already admitted/locked order remains an idempotent replay when closed.
 update foreverlink_private.personalizations set locked_at=now(),submitted_at=now() where order_id=oid;
 r:=public.fl_production('personalizations.lock',buyer,jsonb_build_object('order_id',oid));
 perform pg_temp.assert_control(r->'personalization'->>'locked_at' is not null,'already locked order replay survives admission closure');
end $$;
rollback;
