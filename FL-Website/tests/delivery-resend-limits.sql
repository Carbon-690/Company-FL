-- Isolated local database only. Synthetic queue work; no worker/provider calls.
-- Run after the guest journey and resend limit migrations.
begin;
create function pg_temp.assert_resend(ok boolean,label text) returns void language plpgsql as $$
begin if ok is distinct from true then raise exception 'Assertion failed: %',label; end if; end $$;
create function pg_temp.reject_resend(statement text,label text) returns void language plpgsql as $$
begin
 begin execute statement; exception when sqlstate 'P0001' then return; end;
 raise exception 'Expected rejection: %',label;
end $$;
create function pg_temp.resend_order(buyer uuid) returns uuid language plpgsql as $$
declare oid uuid;
begin
 insert into foreverlink_private.orders(product_id,product_title,template_key,template_version,kind,purchaser_id,current_owner_id,
  request_subject,request_key,amount_minor,currency,status,hosting_months,original_delivery,operational_delivery,paid_at)
 values('xxx2','Melody Secret','melody-secret',2,'paid',buyer,buyer,'resend-fixture',gen_random_uuid()::text,
  6900,'INR','PAID',6,'{"email":"resend@example.invalid"}','{"email":"resend@example.invalid"}',clock_timestamp()-interval '1 hour') returning id into oid;
 insert into foreverlink_private.personalizations(order_id,schema_version,data,locked_at,submitted_at)
 values(oid,2,'{"recipient":"Alex","message":"A synthetic private fixture.","music":[]}',now(),now());
 update foreverlink_private.orders set fulfilment_status='submitted' where id=oid;
 insert into foreverlink_private.payments(order_id,payer_id,purpose,amount_minor,currency,status,provider_mode,provider_key_id,provider_account_id,provider_payment_id,paid_at)
 values(oid,buyer,'purchase',6900,'INR','captured','live','rzp_live_ResendFixture','acc_ResendFixture','pay_Resend'||replace(oid::text,'-',''),clock_timestamp()-interval '1 hour');
 perform public.fl_gift('gifts.prepare',buyer,jsonb_build_object('order_id',oid));
 return oid;
end $$;
do $$
declare buyer uuid; oid uuid; r jsonb; first_request jsonb; revision integer; jobs_before bigint;
begin
 perform pg_temp.assert_resend(exists(select 1 from foreverlink_private.local_environment where singleton and enabled),'isolated local marker');
 select id into buyer from auth.users where email='local.buyer@example.test';
 perform pg_temp.assert_resend(buyer is not null,'local buyer fixture');
 oid:=pg_temp.resend_order(buyer);
 r:=public.fl_production('orders.list',buyer,'{}');
 select item into r from jsonb_array_elements(r->'orders') item where item->>'id'=oid::text;
 perform pg_temp.assert_resend(r->'delivery_resend'->>'remaining'='3','initial delivery leaves all three resends available');
 first_request:=jsonb_build_object('order_id',oid,'request_key','resend-first-request','delivery',jsonb_build_object('email','resend@example.invalid'));
 r:=public.fl_production('delivery.update',buyer,first_request);
 perform pg_temp.assert_resend((r->>'queued')::boolean and r->'order'->'delivery_resend'->>'remaining'='2','same contacts queue one resend and return authoritative allowance');
 select delivery_revision into revision from foreverlink_private.orders where id=oid;
 select count(*) into jobs_before from foreverlink_private.jobs where order_id=oid;
 r:=public.fl_production('delivery.update',buyer,first_request);
 perform pg_temp.assert_resend((r->>'duplicate')::boolean and r->'order'->'delivery_resend'->>'remaining'='2','idempotent retry bypasses cooldown without consuming allowance');
 perform pg_temp.assert_resend((select count(*)=jobs_before from foreverlink_private.jobs where order_id=oid),'retry adds no jobs');
 r:=public.fl_production('delivery.update',buyer,first_request||'{"request_key":"resend-contact-change","delivery":{"email":"changed@example.invalid"}}');
 perform pg_temp.assert_resend(r->>'reason'='cooldown' and r->>'queued'='false' and r->'order'->'delivery_resend'->>'remaining'='2','contact changes cannot bypass cooldown');
 perform pg_temp.assert_resend((select delivery_revision=revision and operational_delivery->>'email'='resend@example.invalid' from foreverlink_private.orders where id=oid),'rejection leaves contacts and revision intact');
 r:=public.fl_production('delivery.resend',buyer,jsonb_build_object('order_id',oid,'request_key','resend-legacy-cooldown','channel','email'));
 perform pg_temp.assert_resend(r->>'reason'='cooldown','standalone resend shares contact-update cooldown');
 insert into foreverlink_private.delivery_requests(order_id,request_key,action,facts,revision,is_resend)
 values(oid,'resend-seeded-second','delivery.resend','{}',revision,true),(oid,'resend-seeded-third','delivery.update','{}',revision,true);
 r:=public.fl_production('delivery.update',buyer,first_request||'{"request_key":"resend-fourth-request"}');
 perform pg_temp.assert_resend(r->>'reason'='daily_limit' and r->'order'->'delivery_resend'->>'remaining'='0','fourth request rejected with authoritative zero remaining');
 r:=public.fl_production('delivery.resend',buyer,jsonb_build_object('order_id',oid,'request_key','resend-legacy-fourth','channel','email'));
 perform pg_temp.assert_resend(r->>'reason'='daily_limit','legacy resend shares per-order daily cap');
 r:=public.fl_production('delivery.update',buyer,first_request);
 perform pg_temp.assert_resend(r->>'duplicate'='true','committed retry works after daily exhaustion');
 perform pg_temp.reject_resend(format('select public.fl_production(''delivery.update'',%L,%L::jsonb)',buyer,(first_request||'{"delivery":{"email":"conflict@example.invalid"}}')::text),'idempotency key cannot change its facts');
 perform pg_temp.reject_resend(format('select public.fl_production(''delivery.resend'',null,%L::jsonb)',jsonb_build_object('order_id',oid,'request_key','resend-unauthorised','channel','email')::text),'unauthorised access');
 r:=public.fl_production('orders.list',buyer,'{}');
 select item into r from jsonb_array_elements(r->'orders') item where item->>'id'=oid::text;
 perform pg_temp.assert_resend(r->'delivery_resend'->>'remaining'='0','reload reads persisted usage');
end $$;

-- Exact boundaries use an internal clock argument, never a client payload.
do $$
declare buyer uuid; oid uuid; r jsonb; midnight timestamptz:='2026-11-15T18:30:00Z';
begin
 select id into buyer from auth.users where email='local.buyer@example.test';
 oid:=pg_temp.resend_order(buyer);
 insert into foreverlink_private.delivery_requests(order_id,request_key,action,facts,revision,is_resend,created_at)
 values(oid,'boundary-resend-1','delivery.update','{}',1,true,midnight-interval '30 minutes'),
  (oid,'boundary-resend-2','delivery.resend','{}',1,true,midnight-interval '20 minutes'),
  (oid,'boundary-resend-3','delivery.update','{}',1,true,midnight-interval '1 minute');
 r:=foreverlink_private.delivery_resend_state(oid,midnight-interval '1 microsecond');
 perform pg_temp.assert_resend(r->>'remaining'='0' and (r->>'reset_at')::timestamptz=midnight,'allowance lasts until Kolkata midnight, not UTC midnight or rolling 24 hours');
 r:=foreverlink_private.delivery_resend_state(oid,midnight);
 perform pg_temp.assert_resend(r->>'remaining'='3' and (r->>'available_at')::timestamptz=midnight+interval '9 minutes','day resets exactly at midnight while cooldown survives');
 r:=foreverlink_private.delivery_resend_state(oid,midnight+interval '9 minutes'-interval '1 microsecond');
 perform pg_temp.assert_resend(r->>'cooldown_until' is not null,'cooldown blocks just before ten minutes');
 r:=foreverlink_private.delivery_resend_state(oid,midnight+interval '9 minutes');
 perform pg_temp.assert_resend(r->>'cooldown_until' is null and (r->>'available_at')::timestamptz=midnight+interval '9 minutes','sending becomes available exactly ten minutes after last resend');
 -- A request at the boundary belongs to the new day, including under a
 -- different database session timezone.
 insert into foreverlink_private.delivery_requests(order_id,request_key,action,facts,revision,is_resend,created_at)
 values(oid,'boundary-new-day','delivery.resend','{}',1,true,midnight);
 perform set_config('TimeZone','America/New_York',true);
 r:=foreverlink_private.delivery_resend_state(oid,midnight);
 perform pg_temp.assert_resend(r->>'remaining'='2' and (r->>'reset_at')::timestamptz=midnight+interval '1 day','new-day request counts once regardless of database timezone');
 perform set_config('TimeZone','UTC',true);
end $$;

create function pg_temp.fail_resend_queue() returns trigger language plpgsql as $$
begin
 if new.kind='notification.gift_ready' and current_setting('foreverlink.test_reject_queue',true)='yes' then
  raise exception using errcode='P0001',message='Synthetic queue failure.';
 end if;
 return new;
end $$;
create trigger fl_test_resend_queue before insert on foreverlink_private.jobs for each row execute function pg_temp.fail_resend_queue();
do $$
declare buyer uuid; oid uuid; other_oid uuid; draft uuid; r jsonb; p jsonb; revision integer; jobs_before bigint;
begin
 select id into buyer from auth.users where email='local.buyer@example.test';
 oid:=pg_temp.resend_order(buyer);
 select delivery_revision into revision from foreverlink_private.orders where id=oid;
 select count(*) into jobs_before from foreverlink_private.jobs where order_id=oid;
 p:=jsonb_build_object('order_id',oid,'request_key','resend-queue-retry','delivery',jsonb_build_object('email','changed@example.invalid','whatsapp','+919876543210'));
 perform set_config('foreverlink.test_reject_queue','yes',true);
 perform pg_temp.reject_resend(format('select public.fl_production(''delivery.update'',%L,%L::jsonb)',buyer,p::text),'queue insertion failure');
 perform set_config('foreverlink.test_reject_queue','no',true);
 perform pg_temp.assert_resend((select count(*)=0 from foreverlink_private.delivery_requests where order_id=oid),'failed queue insertion consumes no allowance');
 perform pg_temp.assert_resend((select delivery_revision=revision and operational_delivery->>'email'='resend@example.invalid' from foreverlink_private.orders where id=oid),'queue failure rolls back contact revision');
 perform pg_temp.assert_resend((select count(*)=jobs_before from foreverlink_private.jobs where order_id=oid),'queue failure leaves original jobs intact');
 r:=public.fl_production('delivery.update',buyer,p);
 perform pg_temp.assert_resend(r->>'queued'='true' and r->'order'->'delivery_resend'->>'remaining'='2','retry of failed queue succeeds with one allowance for two channels');
 perform pg_temp.assert_resend((select count(*)=2 from foreverlink_private.jobs where order_id=oid and kind='notification.gift_ready' and (delivery_binding->>'revision')::integer=revision+1),'both selected channels queued in one request');
 -- A distinct order starts with a distinct allowance.
 other_oid:=pg_temp.resend_order(buyer);
 perform pg_temp.assert_resend(foreverlink_private.delivery_resend_state(other_oid)->>'remaining'='3','allowance belongs to the order, not the account');
 -- Failed validation / already pending standalone work consumes nothing.
 perform pg_temp.reject_resend(format('select public.fl_production(''delivery.resend'',%L,%L::jsonb)',buyer,jsonb_build_object('order_id',other_oid,'request_key','resend-pending-request','channel','email')::text),'pending channel guard retained');
 perform pg_temp.reject_resend(format('select public.fl_production(''delivery.update'',%L,%L::jsonb)',buyer,jsonb_build_object('order_id',other_oid,'request_key','resend-invalid-request','delivery',jsonb_build_object('email','invalid'))::text),'invalid contacts');
 perform pg_temp.assert_resend(foreverlink_private.delivery_resend_state(other_oid)->>'remaining'='3','failed attempts consume no allowance');
 -- Draft contact saves use the checkout path and must not start cooldowns.
 r:=public.fl_production('orders.draft',buyer,'{"product_id":"xxx2","request_key":"resend-draft-fixture","delivery":{"email":"draft@example.invalid"}}');
 draft:=(r->'order'->>'id')::uuid;
 r:=public.fl_production('checkout.delivery',buyer,jsonb_build_object('order_id',draft,'request_key','resend-draft-contact','delivery',jsonb_build_object('email','corrected@example.invalid')));
 perform pg_temp.assert_resend(r->>'queued'='false' and r->'order'->'delivery_resend'->>'remaining'='3' and r->'order'->'delivery_resend'->>'cooldown_until' is null,'pre-release contact saves do not count as resends');
 -- The saved guest capability reaches the same guard and retains order usage.
 update foreverlink_private.orders set purchaser_id=null,current_owner_id=null,guest_hash=repeat('c',64) where id=oid;
 r:=public.fl_production('delivery.update',null,p||jsonb_build_object('request_key','resend-guest-cooldown','_guest_hash',repeat('c',64)));
 perform pg_temp.assert_resend(r->>'reason'='cooldown' and r->'order'->'delivery_resend'->>'remaining'='2','guest contact-update cannot reset order usage');
 -- Move only this fixture's previous request beyond the cooldown. The RPC
 -- uses its real server clock and permits another request after the boundary.
 update foreverlink_private.delivery_requests set created_at=clock_timestamp()-interval '10 minutes' where order_id=oid;
 r:=public.fl_production('delivery.update',null,p||jsonb_build_object('request_key','resend-guest-after-wait','_guest_hash',repeat('c',64)));
 perform pg_temp.assert_resend(r->>'queued'='true' and r->'order'->'delivery_resend'->>'remaining' is not null,'real guest RPC allows request after ten minutes and returns authoritative allowance');
 r:=public.fl_production('delivery.update',null,p||jsonb_build_object('request_key','resend-guest-after-wait','_guest_hash',repeat('c',64)));
 perform pg_temp.assert_resend(r->>'duplicate'='true' and r->'order'->'delivery_resend'->>'remaining' is not null,'guest duplicate response includes allowance');
 perform pg_temp.assert_resend(not has_function_privilege('anon','foreverlink_private.delivery_resend_state(uuid,timestamptz)','EXECUTE')
  and not has_function_privilege('authenticated','public.fl_production_before_delivery_controls(text,uuid,jsonb)','EXECUTE'),'browser cannot bypass the API or spoof the internal clock');
end $$;
rollback;
