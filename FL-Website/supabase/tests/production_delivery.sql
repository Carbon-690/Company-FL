-- Focused receipt checks: all Auth/order/job/provider evidence is synthetic and
-- rolled back. No message is sent, no provider is configured, no real gift exists.
begin;
create or replace function pg_temp.assert_delivery(value boolean,label text) returns void language plpgsql as $$ begin if value is distinct from true then raise exception 'ASSERTION FAILED: %',label; end if; end $$;
create or replace function pg_temp.reject_delivery(command text,label text) returns void language plpgsql as $$ begin execute command; raise exception 'ASSERTION FAILED: expected receipt rejection: %',label; exception when sqlstate 'P0001' then if sqlerrm like 'ASSERTION FAILED:%' then raise; end if; end $$;
insert into auth.users(id,instance_id,aud,role,email,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,is_anonymous,created_at,updated_at)
values('f4900000-0000-4000-8000-000000000001','00000000-0000-0000-0000-000000000000','authenticated','authenticated','delivery-synthetic@example.invalid',now(),'{"provider":"email"}','{}',false,now(),now());
select pg_temp.assert_delivery(not has_function_privilege('anon','public.fl_delivery(text,uuid,jsonb)','EXECUTE'),'anonymous cannot assert delivery');
select pg_temp.assert_delivery(not has_function_privilege('authenticated','public.fl_delivery(text,uuid,jsonb)','EXECUTE'),'authenticated purchaser cannot assert delivery');
select pg_temp.assert_delivery(not has_table_privilege('authenticated','foreverlink_private.notification_events','SELECT'),'receipt audit remains private');
do $$
declare
 buyer uuid:='f4900000-0000-4000-8000-000000000001'; oid uuid; race_jid uuid; race_did uuid; custom_oid uuid; payment_oid uuid; jid uuid; did uuid; lease uuid;
 release_at timestamptz:=clock_timestamp()-interval '2 hours'; accepted timestamptz; event_at timestamptz; old_expiry timestamptz;
 r jsonb; p jsonb; count_before integer;
begin
 -- A real system only obtains these fields from release_order. The fixture
 -- exercises provider acceptance separately from signed receipt confirmation.
 insert into foreverlink_private.orders(product_id,product_title,template_key,kind,purchaser_id,current_owner_id,request_subject,request_key,amount_minor,currency,status,hosting_hours,fulfilment_status,ready_at,released_at,expires_at,retention_until,operational_delivery)
 values('xxx3','Synthetic delivery boundary','hold-me-close','free',buyer,buyer,'receipt-test','receipt-free-order',0,'INR','READY',24,'released',release_at,release_at,release_at+interval '24 hours',release_at+interval '24 hours','{"email":"delivery-synthetic@example.invalid"}') returning id,expires_at into oid,old_expiry;
 insert into foreverlink_private.free_reservations(subject_id,request_date,order_id,admitted_limit) values(buyer,(now() at time zone 'Asia/Kolkata')::date,oid,3);
 lease:=gen_random_uuid();
 insert into foreverlink_private.jobs(kind,order_id,dedupe_key,payload,status,attempts,lease_token,lease_until,created_at)
 values('notification.gift_ready',oid,'receipt-boundary:'||oid,'{"channel":"email"}','running',1,lease,clock_timestamp()+interval '5 minutes',clock_timestamp()-interval '1 hour') returning id into jid;
 insert into foreverlink_private.delivery_attempts(order_id,channel,purpose,status,destination_snapshot,job_id,attempt_number,created_at)
 values(oid,'email','notification.gift_ready','sending','{"destination":"delivery-synthetic@example.invalid"}',jid,1,clock_timestamp()-interval '1 hour') returning id into did;
 accepted:=clock_timestamp()-interval '30 minutes'; event_at:=clock_timestamp()-interval '20 minutes';
 perform public.fl_production('jobs.finish',null,jsonb_build_object('job_id',jid,'lease_token',lease,'success',true,'provider_reference','synthetic-email-ref','accepted_at',accepted));
 perform pg_temp.assert_delivery((select accepted_at=accepted and status='accepted' and delivered_at is null from foreverlink_private.delivery_attempts where id=did),'API acceptance stays acceptance');
 perform pg_temp.assert_delivery((select delivered_at is null and fulfilment_status='released' from foreverlink_private.orders where id=oid),'provider acceptance never marks gift delivered');
 perform pg_temp.assert_delivery((select status='consumed' from foreverlink_private.free_reservations where order_id=oid),'free allowance still consumes on provider acceptance');
 p:=jsonb_build_object('event_id','synthetic-delivered-1','channel','email','provider_reference','synthetic-email-ref','event_type','delivered','occurred_at',to_char(event_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'));
 perform pg_temp.reject_delivery(format('select public.fl_delivery(''notification.receipt'',%L,%L::jsonb)',buyer,p::text),'customer actor cannot claim provider authority');
 r:=public.fl_delivery('notification.receipt',null,p||'{"event_id":"synthetic-unmatched-reference","provider_reference":"unknown-reference"}'::jsonb);
 perform pg_temp.assert_delivery((r->>'buffered')::boolean and not r ? 'order_id' and (select delivered_at is null from foreverlink_private.orders where id=oid),'unmatched reference is retained without claiming an order');
 r:=public.fl_delivery('notification.receipt',null,p||'{"event_id":"synthetic-wrong-channel","channel":"whatsapp"}'::jsonb);
 perform pg_temp.assert_delivery((r->>'buffered')::boolean and not r ? 'order_id' and (select delivered_at is null from foreverlink_private.delivery_attempts where id=did),'provider reference remains channel-bound while unmatched receipt is retained');
 perform pg_temp.reject_delivery(format('select public.fl_delivery(''notification.receipt'',null,%L::jsonb)',(p||jsonb_build_object('occurred_at',to_char((accepted-interval '2 hours') at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"')))::text),'receipt before notification preparation is rejected');
 r:=public.fl_delivery('notification.receipt',null,p);
 perform pg_temp.assert_delivery((r->>'recorded')::boolean and not (r->>'duplicate')::boolean,'valid signed receipt is recorded');
 perform pg_temp.assert_delivery((select delivered_at=event_at and fulfilment_status='delivered' and expires_at=old_expiry from foreverlink_private.orders where id=oid),'receipt establishes delivery without moving hosting');
 perform pg_temp.assert_delivery((select delivered_at=event_at and status='delivered' from foreverlink_private.delivery_attempts where id=did),'attempt records actual delivery');
 r:=public.fl_delivery('notification.receipt',null,p);
 perform pg_temp.assert_delivery((r->>'duplicate')::boolean and (select count(*)=1 from foreverlink_private.notification_events where provider_event_id='synthetic-delivered-1'),'exact receipt replay is idempotent');
 perform pg_temp.reject_delivery(format('select public.fl_delivery(''notification.receipt'',null,%L::jsonb)',(p||'{"event_type":"failed"}'::jsonb)::text),'event identity cannot change facts');
 perform public.fl_delivery('notification.receipt',null,p||jsonb_build_object('event_id','synthetic-late-failure','event_type','failed','occurred_at',to_char((event_at+interval '1 minute') at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"')));
 perform pg_temp.assert_delivery((select delivered_at=event_at and failed_at is not null and status='delivered' from foreverlink_private.delivery_attempts where id=did),'later failure audit does not erase confirmed delivery');
 -- Provider delivery can occur while its API acceptance response is in flight.
 -- The signed event is valid after preparation even before local accepted_at.
 accepted:=clock_timestamp()-interval '1 minute'; event_at:=accepted+interval '100 milliseconds';
 insert into foreverlink_private.jobs(kind,order_id,dedupe_key,payload,status,created_at) values('notification.gift_ready',oid,'receipt-race:'||oid,'{"channel":"email"}','succeeded',accepted-interval '1 minute') returning id into race_jid;
 insert into foreverlink_private.delivery_attempts(order_id,channel,purpose,status,provider_reference,accepted_at,job_id,created_at)
 values(oid,'email','notification.gift_ready','accepted','synthetic-response-race',accepted+interval '1 second',race_jid,accepted) returning id into race_did;
 perform public.fl_delivery('notification.receipt',null,jsonb_build_object('event_id','synthetic-response-race-event','channel','email','provider_reference','synthetic-response-race','event_type','delivered','occurred_at',to_char(event_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"')));
 perform pg_temp.assert_delivery((select delivered_at=event_at and accepted_at=accepted+interval '1 second' from foreverlink_private.delivery_attempts where id=race_did),'signed delivery before locally observed acceptance is retained exactly');
 -- Callback after hosting expiry records historical delivery and cannot reopen it.
 release_at:=clock_timestamp()-interval '2 months';
 insert into foreverlink_private.orders(source,product_title,template_key,kind,purchaser_id,current_owner_id,request_subject,request_key,amount_minor,currency,status,hosting_months,fulfilment_status,ready_at,released_at,expires_at,retention_until,content_cleanup_started_at,content_deleted_at)
 values('custom','Synthetic deleted custom','custom','paid',buyer,buyer,'receipt-custom-expired','receipt-custom-expired',10000,'INR','READY',1,'released',release_at,release_at,release_at+interval '1 month',release_at+interval '1 month 7 days',clock_timestamp()-interval '1 day',clock_timestamp()-interval '1 day') returning id,expires_at into custom_oid,old_expiry;
 insert into foreverlink_private.jobs(kind,order_id,dedupe_key,payload,status,created_at) values('notification.custom_release',custom_oid,'receipt-custom:'||custom_oid,'{"channel":"whatsapp"}','succeeded',release_at) returning id into jid;
 insert into foreverlink_private.delivery_attempts(order_id,channel,purpose,status,provider_reference,accepted_at,job_id,created_at)
 values(custom_oid,'whatsapp','notification.custom_release','accepted','synthetic-whatsapp-ref',release_at+interval '1 hour',jid,release_at+interval '30 minutes') returning id into did;
 event_at:=release_at+interval '2 hours';
 perform public.fl_delivery('notification.receipt',null,jsonb_build_object('event_id','synthetic-whatsapp-delivered','channel','whatsapp','provider_reference','synthetic-whatsapp-ref','event_type','delivered','occurred_at',to_char(event_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"')));
 perform pg_temp.assert_delivery((select delivered_at=event_at and expires_at=old_expiry and content_deleted_at is not null and content_cleanup_started_at is not null from foreverlink_private.orders where id=custom_oid),'late custom delivery receipt retains history without restoring content');
 -- Receipt for payment notification is never gift-delivery evidence.
 insert into foreverlink_private.orders(product_id,product_title,template_key,kind,purchaser_id,current_owner_id,request_subject,request_key,amount_minor,currency,status,hosting_months)
 values('xxx2','Synthetic payment notice','melody-secret','paid',buyer,buyer,'receipt-payment','receipt-payment-order',6900,'INR','PAYMENT_PENDING',6) returning id into payment_oid;
 insert into foreverlink_private.jobs(kind,order_id,dedupe_key,payload,status,created_at) values('notification.payment_confirmed',payment_oid,'receipt-payment:'||payment_oid,'{"channel":"email"}','succeeded',clock_timestamp()-interval '1 hour') returning id into jid;
 insert into foreverlink_private.delivery_attempts(order_id,channel,purpose,status,provider_reference,accepted_at,job_id,created_at)
 values(payment_oid,'email','notification.payment_confirmed','accepted','synthetic-payment-notice',clock_timestamp()-interval '20 minutes',jid,clock_timestamp()-interval '30 minutes') returning id into did;
 perform public.fl_delivery('notification.receipt',null,jsonb_build_object('event_id','synthetic-payment-delivered','channel','email','provider_reference','synthetic-payment-notice','event_type','delivered','occurred_at',to_char((clock_timestamp()-interval '10 minutes') at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"')));
 perform pg_temp.assert_delivery((select delivered_at is null and released_at is null and fulfilment_status='draft' from foreverlink_private.orders where id=payment_oid),'payment notice delivery does not release or deliver gift');
end $$;
select 'production delivery receipt checks passed' as result;
rollback;
