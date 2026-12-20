-- Run only against the disposable local stack, after seed.sql + capture.sql.
-- Every fixture and assertion rolls back. No payment or provider network I/O.
begin;
create function pg_temp.assert_ok(ok boolean,label text) returns void language plpgsql as $$ begin if ok is distinct from true then raise exception 'Assertion failed: %',label; end if; end $$;
create function pg_temp.expect_domain(statement text,label text) returns void language plpgsql as $$ begin begin execute statement; exception when sqlstate 'P0001' then return; end; raise exception 'Expected domain rejection: %',label; end $$;
select pg_temp.assert_ok(to_regprocedure('public.fl_local_capture(text,uuid,jsonb)') is not null,'local capture RPC is installed');
select pg_temp.assert_ok(not has_function_privilege('anon','public.fl_local_capture(text,uuid,jsonb)','EXECUTE') and not has_function_privilege('authenticated','public.fl_local_capture(text,uuid,jsonb)','EXECUTE') and has_function_privilege('service_role','public.fl_local_capture(text,uuid,jsonb)','EXECUTE'),'only service role can invoke local capture');
select pg_temp.assert_ok(public.fl_local_capture('environment.check',null,'{}')='{"local":true,"origin":"https://localhost"}'::jsonb,'runtime can verify the marked local environment');
insert into auth.users(id,instance_id,aud,role,email,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,is_anonymous,created_at,updated_at) values
 ('f4960000-0000-4000-8000-000000000001','00000000-0000-0000-0000-000000000000','authenticated','authenticated','local-capture-buyer@example.invalid',now(),'{"provider":"email"}','{}',false,now(),now()),
 ('f4960000-0000-4000-8000-000000000002','00000000-0000-0000-0000-000000000000','authenticated','authenticated','local-capture-stranger@example.invalid',now(),'{"provider":"email"}','{}',false,now(),now());
do $$
declare buyer uuid:='f4960000-0000-4000-8000-000000000001'; stranger uuid:='f4960000-0000-4000-8000-000000000002'; oid uuid; tid uuid; unlocked uuid; blocked uuid; r jsonb; first_payment uuid; captured timestamptz; binding jsonb;
begin
 r:=public.fl_production('orders.draft',buyer,'{"product_id":"xxx2","request_key":"local-capture-contract","delivery":{"email":"local-recipient@example.invalid"}}'); oid:=(r->'order'->>'id')::uuid;
 perform public.fl_production('personalizations.update',buyer,jsonb_build_object('order_id',oid,'schema_version',2,'data',jsonb_build_object('recipient','Local recipient','message','Local-only frozen content','music','[]'::jsonb)));
 perform public.fl_production('personalizations.lock',buyer,jsonb_build_object('order_id',oid));
 r:=public.fl_gift('gifts.prepare',buyer,jsonb_build_object('order_id',oid));
 perform pg_temp.assert_ok((r->>'prepared')::boolean and not (r->>'released')::boolean,'unpaid preparation cannot release');
 perform pg_temp.assert_ok((select paid_at is null and released_at is null and expires_at is null from foreverlink_private.orders where id=oid) and not exists(select 1 from foreverlink_private.jobs where order_id=oid and kind='notification.gift_ready'),'unpaid order has no entitlement or gift send');
 perform pg_temp.expect_domain(format('select public.fl_gift(''gifts.link'',%L,%L::jsonb)',buyer,jsonb_build_object('order_id',oid)::text),'unpaid gift link denied');
 perform pg_temp.expect_domain(format('select public.fl_local_capture(''payment.confirm'',%L,%L::jsonb)',stranger,jsonb_build_object('order_id',oid,'request_key','local-confirm-contract')::text),'stranger cannot capture another order');
 r:=public.fl_local_capture('payment.confirm',buyer,jsonb_build_object('order_id',oid,'request_key','local-confirm-contract')); first_payment:=(r->'payment'->>'id')::uuid;
 perform pg_temp.assert_ok((r->>'simulated')::boolean and r->'payment'->>'status'='captured' and r->'payment'->>'receipt_reference' like 'LOCAL-SIMULATED-%','capture clearly reports simulated evidence');
 select paid_at into captured from foreverlink_private.orders where id=oid;
 perform pg_temp.assert_ok(captured is not null and (select status='pending' from foreverlink_private.jobs where dedupe_key='fulfilment:'||oid),'capture wakes actual fulfillment');
 perform pg_temp.assert_ok((select amount_minor=(select amount_minor from foreverlink_private.orders where id=oid) and provider_mode='live' and provider_payment_id like 'LOCAL-SIMULATED-%' from foreverlink_private.payments where id=first_payment),'capture uses order price and isolated local evidence');
 select delivery_binding into binding from foreverlink_private.jobs where dedupe_key='local-payment-confirmed:'||first_payment;
 perform pg_temp.assert_ok(binding->>'destination'='local-capture-buyer@example.invalid' and exists(select 1 from foreverlink_private.jobs where dedupe_key='local-payment-confirmed:'||first_payment and status='pending' and payload->>'channel'='email'),'receipt is durably queued to verified purchaser');
 r:=public.fl_local_capture('payment.confirm',buyer,jsonb_build_object('order_id',oid,'request_key','local-confirm-contract'));
 perform pg_temp.assert_ok((r->'payment'->>'id')::uuid=first_payment and (select paid_at=captured from foreverlink_private.orders where id=oid) and (select count(*)=1 from foreverlink_private.payments where order_id=oid) and (select count(*)=1 from foreverlink_private.jobs where dedupe_key='local-payment-confirmed:'||first_payment),'repeat confirmation preserves payment, capture time and receipt');
 perform pg_temp.expect_domain(format('select public.fl_local_capture(''payment.confirm'',%L,%L::jsonb)',buyer,jsonb_build_object('order_id',oid,'request_key','different-confirm-key')::text),'different capture key cannot rewrite confirmation');
 r:=public.fl_gift('gifts.prepare_internal',null,jsonb_build_object('order_id',oid));
 perform pg_temp.assert_ok(not (r->>'released')::boolean and not (r->>'viewable')::boolean,
   'payment must not bypass the three-minute preparation window');
 -- Move only this rolled-back fixture past preparation, still inside the five-minute email window.
 update foreverlink_private.orders set paid_at=captured-interval '4 minutes' where id=oid;
 r:=public.fl_gift('gifts.prepare_internal',null,jsonb_build_object('order_id',oid));
 perform pg_temp.assert_ok((r->>'released')::boolean and (r->>'viewable')::boolean,'existing preparation releases the locally captured gift');
 perform pg_temp.assert_ok((select count(*)=1 from foreverlink_private.jobs where order_id=oid and kind='notification.gift_ready'
   and available_at>=captured+interval '1 minute'),'release schedules one initial email after the delivery window');
 -- A second locked order is permanently Test Mode: the fixture must not convert it.
 r:=public.fl_production('orders.draft',buyer,'{"product_id":"xxx2","request_key":"local-capture-test-order","delivery":{"email":"test-recipient@example.invalid"}}'); tid:=(r->'order'->>'id')::uuid;
 perform public.fl_production('personalizations.update',buyer,jsonb_build_object('order_id',tid,'schema_version',2,'data',jsonb_build_object('recipient','Test recipient','message','Cannot release','music','[]'::jsonb)));
 perform public.fl_production('personalizations.lock',buyer,jsonb_build_object('order_id',tid));
 update foreverlink_private.orders set payment_mode='test' where id=tid;
 insert into foreverlink_private.payments(order_id,payer_id,purpose,amount_minor,currency,status,provider_mode,provider_key_id,provider_account_id,provider_order_id,provider_payment_id,paid_at)
 select id,buyer,'purchase',amount_minor,currency,'captured','test','rzp_test_LocalFixture','acc_LocalFixture','order_LocalFixture','pay_LocalFixture',now() from foreverlink_private.orders where id=tid;
 perform pg_temp.expect_domain(format('select public.fl_local_capture(''payment.confirm'',%L,%L::jsonb)',buyer,jsonb_build_object('order_id',tid,'request_key','local-reject-test')::text),'Test Mode cannot acquire local entitlement');
 perform pg_temp.assert_ok((select payment_mode='test' and paid_at is null and released_at is null and expires_at is null from foreverlink_private.orders where id=tid) and (select count(*)=1 and bool_and(provider_mode='test') from foreverlink_private.payments where order_id=tid) and not exists(select 1 from foreverlink_private.local_capture_confirmations where order_id=tid),'rejected test capture leaves test ledger and entitlement untouched');
 r:=public.fl_production('orders.draft',buyer,'{"product_id":"xxx2","request_key":"local-existing-provider","delivery":{"email":"provider-recipient@example.invalid"}}'); blocked:=(r->'order'->>'id')::uuid;
 perform public.fl_production('personalizations.update',buyer,jsonb_build_object('order_id',blocked,'schema_version',2,'data',jsonb_build_object('recipient','Provider recipient','message','Existing evidence is immutable','music','[]'::jsonb)));
 perform public.fl_production('personalizations.lock',buyer,jsonb_build_object('order_id',blocked));
 insert into foreverlink_private.payments(order_id,payer_id,purpose,amount_minor,currency,provider_order_id)
 select id,buyer,'purchase',amount_minor,currency,'order_ExistingProvider' from foreverlink_private.orders where id=blocked;
 perform pg_temp.expect_domain(format('select public.fl_local_capture(''payment.confirm'',%L,%L::jsonb)',buyer,jsonb_build_object('order_id',blocked,'request_key','local-reject-provider')::text),'existing provider payment cannot be relabelled or captured');
 r:=public.fl_production('orders.draft',buyer,'{"product_id":"xxx2","request_key":"local-capture-unlocked","delivery":{"email":"draft-recipient@example.invalid"}}'); unlocked:=(r->'order'->>'id')::uuid;
 perform pg_temp.expect_domain(format('select public.fl_local_capture(''payment.confirm'',%L,%L::jsonb)',buyer,jsonb_build_object('order_id',unlocked,'request_key','local-reject-draft')::text),'unlocked personalization cannot capture');
 -- Marker removal disables the fixture even for otherwise eligible local orders.
 update foreverlink_private.local_environment set enabled=false where singleton;
 perform pg_temp.expect_domain(format('select public.fl_local_capture(''payment.confirm'',%L,%L::jsonb)',buyer,jsonb_build_object('order_id',oid,'request_key','local-confirm-contract')::text),'missing local enablement fails closed');
end $$;
select 'local synthetic capture rollback checks passed' as result;
rollback;
