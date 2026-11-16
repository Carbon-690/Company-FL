-- Isolated Supabase verification only; fixtures, provider facts and all writes
-- are rolled back. Never run this against the hosted production database.
begin;
create function pg_temp.assert_ok(ok boolean,label text) returns void language plpgsql as $$
begin if ok is distinct from true then raise exception 'Assertion failed: %',label; end if; end $$;
create function pg_temp.expect_domain(statement text,label text) returns void language plpgsql as $$
begin
 begin execute statement; exception when sqlstate 'P0001' then return; end;
 raise exception 'Expected access/domain rejection: %',label;
end $$;
do $$
declare buyer uuid; recipient uuid:=gen_random_uuid(); oid uuid; oid2 uuid; uid uuid; pid uuid; r jsonb; first jsonb; lease text; preview jsonb;
 guest text:=repeat('a',64); other text:=repeat('b',64); manual_job uuid;
 access jsonb:=jsonb_build_object('_guest_hash',repeat('a',64));
 binding jsonb:='{"_mode":"live","_key_id":"rzp_live_GuestFixture","_account_id":"acc_GuestFixture"}'::jsonb;
begin
 perform pg_temp.assert_ok(exists(select 1 from foreverlink_private.local_environment where singleton and enabled),'isolated local environment marker');
 select id into buyer from auth.users where email='local.buyer@example.test';
 perform pg_temp.assert_ok(buyer is not null,'local fixture buyer');
 r:=public.fl_production('orders.draft',null,access||'{"_client_hash":"local-guest-fixture","product_id":"xxx2","request_key":"guest-journey-live-fixture","delivery":{"email":"guest-buyer@example.invalid"}}'::jsonb);
 oid:=(r->'order'->>'id')::uuid;
 perform pg_temp.assert_ok(oid is not null and (select purchaser_id is null and current_owner_id is null and guest_hash=guest from foreverlink_private.orders where id=oid),'guest draft retains null account ownership and hash-only capability');
 first:=public.fl_production('orders.draft',null,access||'{"_client_hash":"local-guest-fixture","product_id":"xxx2","request_key":"guest-journey-live-fixture"}'::jsonb);
 perform pg_temp.assert_ok(first->'order'->>'id'=oid::text,'draft retry returns original order');
 perform pg_temp.expect_domain(format('select public.fl_production(''orders.draft'',null,%L::jsonb)',(access||'{"product_id":"xxx4","request_key":"guest-free-denied"}'::jsonb)::text),'guest-free allowance requires account');
 perform pg_temp.expect_domain(format('select public.fl_production(''checkout.resume'',null,%L::jsonb)',jsonb_build_object('order_id',oid,'_guest_hash',other)::text),'wrong order capability');
 perform pg_temp.expect_domain(format('select public.fl_production(''personalizations.get'',null,%L::jsonb)',jsonb_build_object('order_id',oid)::text),'missing order capability');
 perform pg_temp.expect_domain(format('select public.fl_production(''personalizations.update'',%L,%L::jsonb)',buyer,jsonb_build_object('order_id',oid,'schema_version',2,'data','{}'::jsonb)::text),'unrelated verified account cannot edit guest');
 r:=public.fl_production('uploads.prepare',null,access||jsonb_build_object('order_id',oid,'filename','fixture.jpg','content_type','image/jpeg','size_bytes',3)); uid:=(r->'upload'->>'id')::uuid;
 insert into storage.objects(bucket_id,name,metadata) values('foreverlink-private',r->'upload'->>'path','{"size":3,"mimetype":"image/jpeg"}');
 perform pg_temp.expect_domain(format('select public.fl_production(''uploads.complete'',null,%L::jsonb)',jsonb_build_object('order_id',oid,'upload_id',uid,'_guest_hash',other)::text),'cross-guest completion denied');
 perform public.fl_production('uploads.complete',null,access||jsonb_build_object('order_id',oid,'upload_id',uid));
 r:=public.fl_production('uploads.read',null,access||jsonb_build_object('order_id',oid,'upload_id',uid));
 perform pg_temp.assert_ok(r->'upload'->>'id'=uid::text,'guest media read after completed upload');
 perform pg_temp.expect_domain(format('select public.fl_production(''uploads.read'',null,%L::jsonb)',jsonb_build_object('order_id',oid,'upload_id',uid,'_guest_hash',other)::text),'cross-guest private media denied');
 perform public.fl_production('uploads.delete',null,access||jsonb_build_object('order_id',oid,'upload_id',uid));
 perform public.fl_production('personalizations.update',null,access||jsonb_build_object('order_id',oid,'schema_version',2,'pin','123456','data',jsonb_build_object('recipient','Alex','message','Only for you.','music','[]'::jsonb)));
 r:=public.fl_production('checkout.delivery',null,access||jsonb_build_object('order_id',oid,'request_key','guest-delivery-update','delivery',jsonb_build_object('email','updated-buyer@example.invalid','whatsapp','+919876543210')));
 perform pg_temp.assert_ok(r->'order'->'delivery'->>'email'='updated-buyer@example.invalid','pre-lock delivery update is visible to authorized guest');
 r:=public.fl_production('checkout.resume',null,access||jsonb_build_object('order_id',oid));
 perform pg_temp.assert_ok(r->'order'->>'template_key'='melody-secret' and r->'personalization'->'data'->>'recipient'='Alex' and jsonb_array_length(r->'uploads')=0,'guest resume returns persisted template content and live uploads only');
 perform public.fl_production('personalizations.lock',null,access||jsonb_build_object('order_id',oid));
 perform public.fl_production('personalizations.lock',null,access||jsonb_build_object('order_id',oid));
 perform pg_temp.assert_ok((select locked_at is not null from foreverlink_private.personalizations where order_id=oid) and not exists(select 1 from foreverlink_private.free_reservations where order_id=oid),'paid guest submission locks once without a free allowance');
 perform pg_temp.expect_domain(format('select public.fl_production(''checkout.delivery'',null,%L::jsonb)',(access||jsonb_build_object('order_id',oid,'request_key','guest-delivery-locked','delivery',jsonb_build_object('email','other@example.invalid')))::text),'locked checkout delivery cannot change');
 perform pg_temp.expect_domain(format('select public.fl_payment(''payment.begin'',null,%L::jsonb)',(binding||jsonb_build_object('order_id',oid,'_guest_hash',other))::text),'wrong guest cannot start payment');
 perform pg_temp.expect_domain(format('select public.fl_payment(''payment.begin'',%L,%L::jsonb)',buyer,(binding||jsonb_build_object('order_id',oid))::text),'unrelated account without guest capability cannot start payment');
 r:=public.fl_payment('payment.begin',null,binding||access||jsonb_build_object('order_id',oid)); pid:=(r->'payment'->>'id')::uuid; lease:=r->>'claim_token';
 perform pg_temp.assert_ok(pid is not null and lease is not null and (select payer_id is null from foreverlink_private.payments where id=pid),'guest payment remains bound to null account purchaser');
 r:=public.fl_payment('payment.attach',null,binding||access||jsonb_build_object('payment_id',pid,'claim_token',lease,'provider_order_id','order_GuestJourneyFixture'));
 r:=public.fl_payment('payment.begin',null,binding||access||jsonb_build_object('order_id',oid));
 perform pg_temp.assert_ok(r->'payment'->>'id'=pid::text and r->'payment'->>'provider_order_id'='order_GuestJourneyFixture' and not (r?'claim_token'),'payment retries reuse the same provider order');
 preview:=public.fl_gift('gifts.prepare',null,access||jsonb_build_object('order_id',oid));
 perform pg_temp.assert_ok((preview->>'prepared')::boolean and not (preview->>'released')::boolean,'guest private preparation confers no payment entitlement');
 perform pg_temp.expect_domain(format('select public.fl_gift(''gifts.preview'',null,%L::jsonb)',(access||jsonb_build_object('order_id',oid))::text),'guest content preview remains account-owner-only');
 perform pg_temp.expect_domain(format('select public.fl_gift(''gifts.preview'',%L,%L::jsonb)',buyer,(access||jsonb_build_object('order_id',oid))::text),'signing in without claim does not grant owner preview');
 perform pg_temp.expect_domain(format('select public.fl_gift(''gifts.link'',null,%L::jsonb)',(access||jsonb_build_object('order_id',oid))::text),'unpaid guest gets no recipient gift link');
 perform public.fl_payment('payment.event',null,binding||jsonb_build_object('provider_order_id','order_GuestJourneyFixture','provider_payment_id','pay_GuestJourneyFixture','provider_event_id','verify:pay_GuestJourneyFixture:captured','amount_minor',6900,'currency','INR','status','captured'));
 -- Advance this synthetic capture past the preparation and delivery windows;
 -- time boundaries are exercised separately by dashboard-order-flow.sql.
 update foreverlink_private.orders set paid_at=paid_at-interval '6 minutes' where id=oid;
 r:=public.fl_gift('gifts.prepare',null,access||jsonb_build_object('order_id',oid));
 perform pg_temp.assert_ok((r->>'released')::boolean and (r->>'viewable')::boolean,'verified live ledger facts release guest gift through existing renderer');
 r:=public.fl_gift('gifts.link',null,access||jsonb_build_object('order_id',oid));
 perform pg_temp.assert_ok(r->>'url' like '%#gift=%','released guest retrieves stable recipient link');
 perform pg_temp.expect_domain(format('select public.fl_gift(''gifts.link'',null,%L::jsonb)',jsonb_build_object('order_id',oid,'_guest_hash',other)::text),'different guest cannot recover gift link');
 r:=public.fl_production('checkout.resume',null,access||jsonb_build_object('order_id',oid));
 perform pg_temp.assert_ok((r->'order'->>'artifact_available')::boolean and r->'order'->>'role'='guest' and r->'payment'->>'status'='captured' and r->'payment'->>'receipt_reference' like 'FL-R-%' and jsonb_array_length(r->'order'->'delivery_status')=2,'success resume includes real availability guest role receipt and both channel facts');
 perform pg_temp.assert_ok(not exists(select 1 from foreverlink_private.jobs where order_id=oid and kind='notification.payment_confirmed'),'guest receipt creates no account-email job with null destination');
 select id into manual_job from foreverlink_private.jobs where order_id=oid and kind='notification.gift_ready' and payload->>'channel'='whatsapp';
 update foreverlink_private.jobs set status='succeeded',attempts=1 where id=manual_job;
 insert into foreverlink_private.delivery_attempts(order_id,channel,purpose,status,destination_snapshot,job_id,attempt_number,provider_reference,accepted_at)
 values(oid,'email','notification.gift_ready','accepted','{"destination":"operator-fixture@example.invalid"}',manual_job,1,'guest-manual-fixture',now());
 perform pg_temp.expect_domain(format('select public.fl_production(''delivery.resend'',null,%L::jsonb)',(access||jsonb_build_object('order_id',oid,'request_key','guest-manual-duplicate','channel','whatsapp'))::text),'guest cannot duplicate a WhatsApp request awaiting manual sending');
 perform pg_temp.expect_domain(format('select public.fl_production(''checkout.claim'',null,%L::jsonb)',(access||jsonb_build_object('order_id',oid))::text),'claim requires verified account');
 perform pg_temp.expect_domain(format('select public.fl_production(''checkout.claim'',%L,%L::jsonb)',buyer,jsonb_build_object('order_id',oid,'_guest_hash',other)::text),'claim requires exact guest capability');
 r:=public.fl_production('checkout.claim',buyer,access||jsonb_build_object('order_id',oid));
 perform pg_temp.assert_ok((r->>'claimed')::boolean and (select purchaser_id=buyer and current_owner_id=buyer and guest_hash is null from foreverlink_private.orders where id=oid) and (select payer_id=buyer from foreverlink_private.payments where id=pid),'verified account claim atomically binds ownership and ledger and revokes guest capability');
 perform pg_temp.expect_domain(format('select public.fl_production(''checkout.resume'',null,%L::jsonb)',(access||jsonb_build_object('order_id',oid))::text),'claimed capability no longer authorizes guest content');
 perform pg_temp.expect_domain(format('select public.fl_payment(''payment.read'',null,%L::jsonb)',(binding||access||jsonb_build_object('order_id',oid))::text),'claimed capability no longer authorizes payments');
 r:=public.fl_payment('payment.read',buyer,binding||jsonb_build_object('order_id',oid));
 perform pg_temp.assert_ok(r->'payment'->>'status'='captured','claimed account payment still satisfies purchaser binding');
 r:=public.fl_production('checkout.claim',buyer,jsonb_build_object('order_id',oid));
 perform pg_temp.assert_ok((r->>'claimed')::boolean,'claim retry is idempotent for the resulting owner');
 insert into auth.users(id,email,email_confirmed_at,is_anonymous) values(recipient,'local.transfer-recipient@example.invalid',now(),false);
 update foreverlink_private.orders set current_owner_id=recipient where id=oid;
 perform pg_temp.expect_domain(format('select public.fl_production(''checkout.resume'',%L,%L::jsonb)',recipient,jsonb_build_object('order_id',oid)::text),'transfer recipient cannot inspect purchaser checkout and payment receipt');
 perform pg_temp.expect_domain(format('select public.fl_production(''checkout.status'',%L,%L::jsonb)',recipient,jsonb_build_object('order_id',oid)::text),'transfer recipient gains no purchaser status access');
 perform pg_temp.expect_domain(format('select public.fl_production(''checkout.resume'',%L,%L::jsonb)',buyer,jsonb_build_object('order_id',oid)::text),'previous owner cannot resume transferred private content');
 r:=public.fl_production('checkout.status',buyer,jsonb_build_object('order_id',oid));
 perform pg_temp.assert_ok((r->'order'->>'amount_minor')::integer=6900,'original purchaser keeps financial status after transfer');
 r:=public.fl_production('orders.get',recipient,jsonb_build_object('order_id',oid));
 perform pg_temp.assert_ok(r->'order'->'amount_minor'='null'::jsonb and jsonb_array_length(r->'payments')=0,'existing transferred-owner account view keeps finances private');
 update foreverlink_private.orders set current_owner_id=buyer where id=oid;
 update foreverlink_private.orders set content_cleanup_started_at=now() where id=oid;
 r:=public.fl_production('checkout.resume',buyer,jsonb_build_object('order_id',oid));
 perform pg_temp.assert_ok(r->'personalization'='null'::jsonb and jsonb_array_length(r->'uploads')=0 and r->'payment'->>'status'='captured','content cleanup removes private content while retaining purchaser receipt');
 -- Paid guest Test Mode captures stay isolated from live release.
 r:=public.fl_production('orders.draft',null,jsonb_build_object('_guest_hash',other,'_client_hash','local-guest-fixture','product_id','xxx2','request_key','guest-journey-test-fixture','delivery',jsonb_build_object('email','test-buyer@example.invalid'))); oid2:=(r->'order'->>'id')::uuid;
 perform public.fl_production('personalizations.update',null,jsonb_build_object('order_id',oid2,'_guest_hash',other,'schema_version',2,'data',jsonb_build_object('recipient','Test Alex','message','Test only.','music','[]'::jsonb)));
 perform public.fl_production('personalizations.lock',null,jsonb_build_object('order_id',oid2,'_guest_hash',other));
 binding:=jsonb_build_object('_mode','test','_key_id','rzp_test_GuestFixture','_account_id','acc_GuestFixture');
 r:=public.fl_payment('payment.begin',null,binding||jsonb_build_object('order_id',oid2,'_guest_hash',other));
 perform pg_temp.assert_ok(r->'payment'->>'provider_mode'='test' and (select payment_mode='test' and paid_at is null from foreverlink_private.orders where id=oid2),'guest Test Mode remains isolated');
 perform pg_temp.expect_domain(format('select public.fl_payment(''payment.begin'',null,%L::jsonb)',jsonb_build_object('_mode','live','_key_id','rzp_live_GuestFixture','_account_id','acc_GuestFixture','order_id',oid2,'_guest_hash',other)::text),'guest Test Mode order cannot become live');
 perform pg_temp.assert_ok(not has_function_privilege('anon','public.fl_production(text,uuid,jsonb)','EXECUTE') and not has_function_privilege('authenticated','public.fl_payment(text,uuid,jsonb)','EXECUTE') and not has_function_privilege('service_role','foreverlink_private.guest_order_access(foreverlink_private.orders,text)','EXECUTE'),'RPC and helper privileges remain service-only');
end $$;
select 'guest journey rollback checks passed' as result;
rollback;
