-- Synthetic signed receipt facts only; every fixture and assertion is rolled back.
-- Run in an isolated database after the delivery migrations. No provider sends.
begin;
create or replace function pg_temp.assert_receipt(value boolean,label text) returns void language plpgsql as $$ begin if value is distinct from true then raise exception 'ASSERTION FAILED: %',label; end if; end $$;
create or replace function pg_temp.reject_receipt(command text,label text) returns void language plpgsql as $$ begin execute command; raise exception 'ASSERTION FAILED: expected rejection: %',label; exception when sqlstate 'P0001' then if sqlerrm like 'ASSERTION FAILED:%' then raise; end if; end $$;

select pg_temp.assert_receipt(not has_function_privilege('anon','public.fl_delivery(text,uuid,jsonb)','EXECUTE'),'anonymous cannot buffer or replay receipts');
select pg_temp.assert_receipt(not has_function_privilege('authenticated','public.fl_delivery(text,uuid,jsonb)','EXECUTE'),'purchaser cannot buffer or replay receipts');
select pg_temp.assert_receipt(has_function_privilege('service_role','public.fl_delivery(text,uuid,jsonb)','EXECUTE'),'service worker can buffer and replay receipts');
select pg_temp.assert_receipt(not has_function_privilege('service_role','public.fl_delivery_before_receipt_inbox(text,uuid,jsonb)','EXECUTE'),'service cannot bypass inbox identity checks');
select pg_temp.assert_receipt(not has_table_privilege('anon','foreverlink_private.notification_receipt_inbox','SELECT') and not has_table_privilege('authenticated','foreverlink_private.notification_receipt_inbox','SELECT') and not has_table_privilege('service_role','foreverlink_private.notification_receipt_inbox','SELECT'),'inbox has no direct client grants');
select pg_temp.assert_receipt((select relrowsecurity from pg_class where oid='foreverlink_private.notification_receipt_inbox'::regclass),'inbox uses RLS');
insert into auth.users(id,instance_id,aud,role,email,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,is_anonymous,created_at,updated_at)
values('f4910000-0000-4000-8000-000000000001','00000000-0000-0000-0000-000000000000','authenticated','authenticated','receipt-inbox@example.invalid',now(),'{"provider":"email"}','{}',false,now(),now());

do $$
declare
 buyer uuid:='f4910000-0000-4000-8000-000000000001'; oid uuid; jid uuid; did uuid; sweep_jid uuid; sweep_did uuid; expired_oid uuid; expired_jid uuid; expired_did uuid;
 release_at timestamptz:=clock_timestamp()-interval '2 hours'; event_at timestamptz:=clock_timestamp()-interval '10 minutes'; expiry timestamptz; early jsonb; r jsonb; at_text text;
begin
 insert into foreverlink_private.orders(product_id,product_title,template_key,kind,purchaser_id,current_owner_id,request_subject,request_key,amount_minor,currency,status,hosting_hours,fulfilment_status,ready_at,released_at,expires_at,retention_until,operational_delivery)
 values('xxx3','Synthetic receipt inbox','hold-me-close','free',buyer,buyer,'receipt-inbox','receipt-inbox-order',0,'INR','READY',24,'released',release_at,release_at,release_at+interval '24 hours',release_at+interval '24 hours','{"email":"chosen-recipient@example.invalid"}') returning id,expires_at into oid,expiry;
 insert into foreverlink_private.jobs(kind,order_id,dedupe_key,payload,status,created_at)
 values('notification.gift_ready',oid,'receipt-inbox:'||oid,'{"channel":"email"}','running',release_at) returning id into jid;
 insert into foreverlink_private.delivery_attempts(order_id,channel,purpose,status,destination_snapshot,job_id,created_at)
 values(oid,'email','notification.gift_ready','sending','{"destination":"chosen-recipient@example.invalid"}',jid,release_at+interval '1 minute') returning id into did;
 at_text:=to_char(event_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"');
 early:=jsonb_build_object('event_id','inbox-early-delivery','channel','email','provider_reference','inbox-early-provider','event_type','delivered','occurred_at',at_text);
 perform pg_temp.reject_receipt(format('select public.fl_delivery(''notification.receipt'',%L,%L::jsonb)',buyer,early::text),'purchaser actor cannot assert receipt authority');
 perform pg_temp.reject_receipt(format('select public.fl_delivery(''notification.replay'',%L,%L::jsonb)',buyer,'{"channel":"email","provider_reference":"inbox-early-provider"}'),'purchaser actor cannot replay');
 perform pg_temp.reject_receipt(format('select public.fl_delivery(''notification.sweep'',%L,''{}''::jsonb)',buyer),'purchaser actor cannot sweep');
 r:=public.fl_delivery('notification.receipt',null,early);
 perform pg_temp.assert_receipt((r->>'buffered')::boolean and not (r->>'recorded')::boolean and not r ? 'order_id','early provider receipt is durably buffered without claimed order');
 perform pg_temp.assert_receipt((select count(*)=1 from foreverlink_private.notification_receipt_inbox where provider_event_id='inbox-early-delivery'),'early callback survives absent provider ID');
 perform pg_temp.assert_receipt((select delivered_at is null and current_owner_id=buyer and expires_at=expiry from foreverlink_private.orders where id=oid),'unmatched receipt changes no order, owner or hosting');
 r:=public.fl_delivery('notification.receipt',null,early||jsonb_build_object('occurred_at',to_char(event_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US')||'+00:00'));
 perform pg_temp.assert_receipt((r->>'duplicate')::boolean and (select count(*)=1 from foreverlink_private.notification_receipt_inbox where provider_event_id='inbox-early-delivery'),'normalized duplicate is one durable fact');
 perform pg_temp.reject_receipt(format('select public.fl_delivery(''notification.receipt'',null,%L::jsonb)',(early||'{"event_type":"failed"}'::jsonb)::text),'buffered event identity cannot change type');
 perform pg_temp.reject_receipt(format('select public.fl_delivery(''notification.receipt'',null,%L::jsonb)',(early||'{"provider_reference":"another-provider"}'::jsonb)::text),'buffered event identity cannot change provider ID');
 perform pg_temp.reject_receipt(format('select public.fl_delivery(''notification.receipt'',null,%L::jsonb)',(early||jsonb_build_object('order_id',oid))::text),'caller cannot assign an order to an unmatched receipt');
 perform pg_temp.reject_receipt(format('select public.fl_delivery(''notification.receipt'',null,%L::jsonb)',(early||'{"destination":"chosen-recipient@example.invalid"}'::jsonb)::text),'destination cannot correlate receipt');
 perform public.fl_delivery('notification.receipt',null,early||jsonb_build_object('event_id','inbox-early-failure','event_type','failed','occurred_at',to_char((event_at+interval '1 minute') at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"')));
 r:=public.fl_delivery('notification.replay',null,'{"channel":"email","provider_reference":"inbox-early-provider"}');
 perform pg_temp.assert_receipt((r->>'replayed')::integer=0,'replay before acceptance leaves early event intact');

 -- Local acceptance can be observed after the provider delivered the message.
 update foreverlink_private.delivery_attempts set provider_reference='inbox-early-provider',accepted_at=event_at+interval '1 second',status='accepted' where id=did;
 update foreverlink_private.jobs set status='succeeded' where id=jid;
 r:=public.fl_delivery('notification.replay',null,'{"channel":"email","provider_reference":"inbox-early-provider"}');
 perform pg_temp.assert_receipt((r->>'replayed')::integer=2 and (select count(*)=0 from foreverlink_private.notification_receipt_inbox where provider_event_id in ('inbox-early-delivery','inbox-early-failure')),'acceptance replays early delivery and failure exactly once');
 perform pg_temp.assert_receipt((select delivered_at=event_at and failed_at=event_at+interval '1 minute' and accepted_at=event_at+interval '1 second' and status='delivered' from foreverlink_private.delivery_attempts where id=did),'actual provider timestamps and later failure survive response race');
 perform pg_temp.assert_receipt((select delivered_at=event_at and expires_at=expiry and current_owner_id=buyer from foreverlink_private.orders where id=oid),'replay preserves hosting and ownership');
 r:=public.fl_delivery('notification.receipt',null,early);
 perform pg_temp.assert_receipt((r->>'duplicate')::boolean and (select count(*)=1 from foreverlink_private.notification_events where provider_event_id='inbox-early-delivery'),'redelivery after reconciliation is deduplicated against final history');
 perform pg_temp.reject_receipt(format('select public.fl_delivery(''notification.receipt'',null,%L::jsonb)',(early||'{"event_type":"failed"}'::jsonb)::text),'final event history prevents conflicting receipt replay');
 r:=public.fl_delivery('notification.replay',null,'{"channel":"email","provider_reference":"inbox-early-provider"}');
 perform pg_temp.assert_receipt((r->>'replayed')::integer=0,'repeated replay is harmless');
 perform public.fl_delivery('notification.receipt',null,early||jsonb_build_object('event_id','inbox-older-failure','event_type','failed','occurred_at',to_char((event_at-interval '1 minute') at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"')));
 perform public.fl_delivery('notification.receipt',null,early||jsonb_build_object('event_id','inbox-later-failure','event_type','failed','occurred_at',to_char((event_at+interval '1 minute') at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"')));
 perform pg_temp.assert_receipt((select status='delivered' and delivered_at=event_at and failed_at=event_at-interval '1 minute' from foreverlink_private.delivery_attempts where id=did),'out-of-order and later failures remain history without erasing delivery');

 -- Wrong channel stays unmatched despite matching another channel's provider ID.
 r:=public.fl_delivery('notification.receipt',null,early||'{"event_id":"inbox-wrong-channel","channel":"whatsapp"}'::jsonb);
 perform pg_temp.assert_receipt((r->>'buffered')::boolean and not r ? 'order_id','provider ID is channel bound');
 r:=public.fl_delivery('notification.replay',null,'{"channel":"whatsapp","provider_reference":"inbox-early-provider"}');
 perform pg_temp.assert_receipt((r->>'replayed')::integer=0,'wrong channel cannot claim an existing attempt');

 -- A worker restart sweeps matched events even when immediate replay was lost.
 insert into foreverlink_private.jobs(kind,order_id,dedupe_key,payload,status,created_at)
 values('notification.gift_ready',oid,'receipt-inbox-sweep:'||oid,'{"channel":"whatsapp"}','running',release_at) returning id into sweep_jid;
 insert into foreverlink_private.delivery_attempts(order_id,channel,purpose,status,job_id,created_at)
 values(oid,'whatsapp','notification.gift_ready','sending',sweep_jid,release_at+interval '1 minute') returning id into sweep_did;
 perform public.fl_delivery('notification.receipt',null,early||'{"event_id":"inbox-sweep-delivery","channel":"whatsapp","provider_reference":"inbox-sweep-provider"}'::jsonb);
 perform public.fl_delivery('notification.receipt',null,early||jsonb_build_object('event_id','inbox-invalid-timing','channel','whatsapp','provider_reference','inbox-sweep-provider','occurred_at',to_char((release_at-interval '1 minute') at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"')));
 update foreverlink_private.delivery_attempts set provider_reference='inbox-sweep-provider',accepted_at=event_at+interval '1 second',status='accepted' where id=sweep_did;
 update foreverlink_private.jobs set status='succeeded' where id=sweep_jid;
 r:=public.fl_delivery('notification.sweep',null,'{}');
 perform pg_temp.assert_receipt((r->>'replayed')::integer=1 and (r->>'rejected')::integer=1,'bounded sweep recovers acceptance and isolates invalid timing');
 perform pg_temp.assert_receipt((select status='delivered' and delivered_at=event_at from foreverlink_private.delivery_attempts where id=sweep_did),'one bad early receipt does not block valid receipt');
 perform pg_temp.assert_receipt((select state='rejected' and rejection_code='receipt_not_applicable' from foreverlink_private.notification_receipt_inbox where provider_event_id='inbox-invalid-timing'),'invalid correlation is retained for reconciliation without raw error details');
 r:=public.fl_delivery('notification.sweep',null,'{}');
 perform pg_temp.assert_receipt((r->>'replayed')::integer=0 and (r->>'rejected')::integer=0,'sweep does not repeatedly retry rejected facts');

 -- A late matching receipt records a fact while the gift remains expired/deleted.
 release_at:=clock_timestamp()-interval '2 months';
 insert into foreverlink_private.orders(source,product_title,template_key,kind,purchaser_id,current_owner_id,request_subject,request_key,amount_minor,currency,status,hosting_months,fulfilment_status,ready_at,released_at,expires_at,retention_until,content_cleanup_started_at,content_deleted_at)
 values('custom','Synthetic expired inbox','custom','paid',buyer,buyer,'receipt-inbox-expired','receipt-inbox-expired',10000,'INR','READY',1,'released',release_at,release_at,release_at+interval '1 month',release_at+interval '1 month 7 days',clock_timestamp()-interval '1 day',clock_timestamp()-interval '1 day') returning id,expires_at into expired_oid,expiry;
 insert into foreverlink_private.jobs(kind,order_id,dedupe_key,payload,status,created_at) values('notification.custom_release',expired_oid,'receipt-inbox-expired:'||expired_oid,'{"channel":"email"}','succeeded',release_at) returning id into expired_jid;
 perform public.fl_delivery('notification.receipt',null,early||jsonb_build_object('event_id','inbox-expired-delivery','provider_reference','inbox-expired-provider','occurred_at',to_char((release_at+interval '2 hours') at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"')));
 insert into foreverlink_private.delivery_attempts(order_id,channel,purpose,status,provider_reference,accepted_at,job_id,created_at)
 values(expired_oid,'email','notification.custom_release','accepted','inbox-expired-provider',release_at+interval '1 hour',expired_jid,release_at+interval '30 minutes') returning id into expired_did;
 perform public.fl_delivery('notification.replay',null,'{"channel":"email","provider_reference":"inbox-expired-provider"}');
 perform pg_temp.assert_receipt((select delivered_at=release_at+interval '2 hours' and expires_at=expiry and content_deleted_at is not null and content_cleanup_started_at is not null from foreverlink_private.orders where id=expired_oid),'late replay never reopens hosting or content');

 -- Bounded retention is based on first local receipt, never refreshed by retries.
 update foreverlink_private.notification_receipt_inbox set received_at=clock_timestamp()-interval '8 days' where provider_event_id='inbox-wrong-channel';
 perform public.fl_delivery('notification.sweep',null,'{}');
 perform pg_temp.assert_receipt(not exists(select 1 from foreverlink_private.notification_receipt_inbox where provider_event_id='inbox-wrong-channel'),'expired unmatched facts are cleaned in bounded batches');

 -- A burst of unique signed events cannot grow one unmatched reference forever.
 insert into foreverlink_private.notification_receipt_inbox(id,channel,provider_event_id,provider_reference,event_type,occurred_at,facts)
 select 'email:inbox-capacity-'||n,'email','inbox-capacity-'||n,'inbox-capacity-provider','delivered',event_at,
   jsonb_build_object('channel','email','provider_reference','inbox-capacity-provider','event_type','delivered','occurred_at',event_at)
 from generate_series(1,99) n;
 r:=public.fl_delivery('notification.receipt',null,early||'{"event_id":"inbox-capacity-100","provider_reference":"inbox-capacity-provider"}'::jsonb);
 perform pg_temp.assert_receipt((r->>'buffered')::boolean,'one provider reference may retain its bounded hundredth fact');
 perform pg_temp.reject_receipt(format('select public.fl_delivery(''notification.receipt'',null,%L::jsonb)',(early||'{"event_id":"inbox-capacity-101","provider_reference":"inbox-capacity-provider"}'::jsonb)::text),'reference admission stops at one hundred facts');
 perform pg_temp.assert_receipt((select count(*)=100 from foreverlink_private.notification_receipt_inbox where channel='email' and provider_reference='inbox-capacity-provider'),'capacity rejection neither drops retained facts nor adds an unacknowledged fact');

 -- Keep the per-channel ceiling independently of reference cardinality.
 insert into foreverlink_private.notification_receipt_inbox(id,channel,provider_event_id,provider_reference,event_type,occurred_at,facts)
 select 'email:inbox-channel-capacity-'||n,'email','inbox-channel-capacity-'||n,'inbox-channel-provider-'||n,'delivered',event_at,
   jsonb_build_object('channel','email','provider_reference','inbox-channel-provider-'||n,'event_type','delivered','occurred_at',event_at)
 from generate_series(1,5000-(select count(*)::integer from foreverlink_private.notification_receipt_inbox where channel='email')) n;
 perform pg_temp.reject_receipt(format('select public.fl_delivery(''notification.receipt'',null,%L::jsonb)',(early||'{"event_id":"inbox-channel-overflow","provider_reference":"inbox-channel-overflow"}'::jsonb)::text),'channel admission stops at five thousand facts');
 perform pg_temp.assert_receipt((select count(*)=5000 from foreverlink_private.notification_receipt_inbox where channel='email'),'channel capacity remains bounded');
end $$;
select 'gift delivery receipt inbox checks passed' as result;
rollback;
