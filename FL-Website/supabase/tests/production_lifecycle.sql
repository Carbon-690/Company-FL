-- Owner-run behavioral checks. Synthetic Auth/order/Storage metadata fixtures
-- exist only inside this rollback transaction; no actual artifact is generated.
begin;
create or replace function pg_temp.assert_ok(value boolean,label text) returns void language plpgsql as $$ begin if value is distinct from true then raise exception 'ASSERTION FAILED: %',label; end if; end $$;
create or replace function pg_temp.expect_domain(command text,label text) returns void language plpgsql as $$ begin execute command; raise exception 'ASSERTION FAILED: expected rejection: %',label; exception when sqlstate 'P0001' then if sqlerrm like 'ASSERTION FAILED:%' then raise; end if; end $$;
insert into auth.users(id,instance_id,aud,role,email,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,is_anonymous,created_at,updated_at) values
 ('f3900000-0000-4000-8000-000000000001','00000000-0000-0000-0000-000000000000','authenticated','authenticated','lifecycle-buyer@example.invalid',now(),'{"provider":"email"}','{}',false,now(),now()),
 ('f3900000-0000-4000-8000-000000000002','00000000-0000-0000-0000-000000000000','authenticated','authenticated','lifecycle-other@example.invalid',now(),'{"provider":"email"}','{}',false,now(),now()),
 ('f3900000-0000-4000-8000-000000000003','00000000-0000-0000-0000-000000000000','authenticated','authenticated','lifecycle-admin@example.invalid',now(),'{"provider":"email"}','{}',false,now(),now());
insert into foreverlink_private.admin_users(user_id) values('f3900000-0000-4000-8000-000000000003');
select pg_temp.assert_ok(not has_function_privilege('anon','public.fl_production(text,uuid,jsonb)','EXECUTE'),'anonymous cannot call production RPC');
select pg_temp.assert_ok(not has_function_privilege('authenticated','public.fl_production(text,uuid,jsonb)','EXECUTE'),'customer cannot impersonate service actor');
select pg_temp.assert_ok(not has_table_privilege('authenticated','foreverlink_private.personalizations','SELECT'),'no direct personalization read');
select pg_temp.assert_ok(not has_table_privilege('service_role','foreverlink_private.uploads','INSERT'),'service writes through RPC only');
select pg_temp.assert_ok((select not public from storage.buckets where id='foreverlink-private'),'uploads bucket is private');

do $$
declare buyer uuid:='f3900000-0000-4000-8000-000000000001'; other_user uuid:='f3900000-0000-4000-8000-000000000002'; admin_user uuid:='f3900000-0000-4000-8000-000000000003';
 r jsonb; again jsonb; i integer; extra_oid uuid; oid uuid; fid uuid; paid_oid uuid; free_oid uuid; upload_id uuid; lease jsonb; due_oid uuid; paths jsonb; t jsonb; code_hash text:=repeat('a',64); snapshot jsonb;
begin
 update foreverlink_private.settings set busy_period=false where singleton;
 update foreverlink_private.products set hosting_months=2 where id='xxx2';
 r:=public.fl_production('orders.draft',buyer,'{"product_id":"xxx2","request_key":"production-paid-draft","delivery":{"email":"lifecycle-buyer@example.invalid"}}');
 oid:=(r->'order'->>'id')::uuid; paid_oid:=oid;
 perform pg_temp.assert_ok(r->'order'->>'reference' ~ '^[0-9]{6}$','six digit support reference');
 perform pg_temp.assert_ok((r->'order'->>'hosting_months')::int=2,'paid hosting snapshotted from product');
 update foreverlink_private.products set hosting_months=3 where id='xxx2';
 again:=public.fl_production('orders.draft',buyer,'{"product_id":"xxx2","request_key":"production-paid-draft","delivery":{"email":"lifecycle-buyer@example.invalid"}}');
 perform pg_temp.assert_ok(again->'order'->>'id'=oid::text and (again->'order'->>'hosting_months')::int=2,'replay reuses immutable snapshot');
 perform pg_temp.expect_domain(format('select public.fl_production(''personalizations.get'',%L,''{"order_id":"%s"}'')',other_user,oid),'cross-user draft denied');
 perform pg_temp.expect_domain(format('select public.fl_production(''orders.get'',%L,''{"order_id":"%s"}'')',other_user,oid),'cross-user order denied');
 perform pg_temp.expect_domain(format('select public.fl_production(''personalizations.update'',%L,''{"order_id":"%s","schema_version":2,"data":{}}'')',buyer,oid),'unregistered schema version denied');
 perform pg_temp.expect_domain(format('select public.fl_production(''personalizations.update'',%L,''{"order_id":"%s","schema_version":1,"data":{"injected":"field"}}'')',buyer,oid),'unsupported keys denied');
 r:=public.fl_production('uploads.prepare',buyer,jsonb_build_object('order_id',oid,'filename','photo.jpg','content_type','image/jpeg','size_bytes',32));
 upload_id:=(r->'upload'->>'id')::uuid;
 perform pg_temp.assert_ok(r->'upload'->>'path'='orders/'||oid||'/'||upload_id,'uploads are bound to order and opaque file ID');
 perform pg_temp.expect_domain(format('select public.fl_production(''uploads.inspect'',%L,''{"upload_id":"%s"}'')',other_user,upload_id),'cross-user upload denied');
 perform pg_temp.expect_domain(format('select public.fl_production(''uploads.complete'',%L,''{"upload_id":"%s"}'')',buyer,upload_id),'missing storage object denied');
 -- Synthetic Storage metadata only, rolled back; no network file exists.
 insert into storage.objects(bucket_id,name,metadata) values('foreverlink-private','orders/'||oid||'/'||upload_id,'{"size":32,"mimetype":"image/jpeg"}');
 perform public.fl_production('uploads.complete',buyer,jsonb_build_object('upload_id',upload_id));
 r:=public.fl_production('orders.draft',buyer,'{"product_id":"xxx3","request_key":"production-free-draft","delivery":{"email":"lifecycle-buyer@example.invalid"}}');
 free_oid:=(r->'order'->>'id')::uuid;
 perform pg_temp.expect_domain(format('select public.fl_production(''personalizations.update'',%L,''{"order_id":"%s","schema_version":1,"data":{"photos":["%s"]}}'')',buyer,free_oid,upload_id),'same customer cannot borrow another order upload');
 perform public.fl_production('personalizations.update',buyer,jsonb_build_object('order_id',oid,'schema_version',1,'data',jsonb_build_object('recipient','Synthetic Recipient','sender','Synthetic Sender','message','Synthetic private test message','photos',jsonb_build_array(upload_id))));
 r:=public.fl_production('personalizations.lock',buyer,jsonb_build_object('order_id',oid));
 perform pg_temp.assert_ok(r->'order'->>'released_at' is null and (r->'order'->>'hosting_active')::boolean=false,'submission neither releases nor starts hosting');
 perform public.fl_production('personalizations.lock',buyer,jsonb_build_object('order_id',oid));
 perform pg_temp.expect_domain(format('select public.fl_production(''personalizations.update'',%L,''{"order_id":"%s","schema_version":1,"data":{}}'')',buyer,oid),'content locked after submission');
 perform pg_temp.expect_domain(format('update foreverlink_private.orders set amount_minor=1 where id=%L',oid),'submitted price snapshot immutable');
 perform pg_temp.expect_domain(format('select foreverlink_private.release_order(%L,null,''test-renderer-v1'')',oid),'unpaid artifact cannot release');
 perform pg_temp.expect_domain(format('select public.fl_production(''payment.prepare'',%L,''{"order_id":"%s"}'')',buyer,oid),'payment integration unavailable');
 perform public.fl_production('personalizations.update',buyer,jsonb_build_object('order_id',free_oid,'schema_version',1,'data','{"recipient":"Test","sender":"Test","message":"Private synthetic free test"}'::jsonb));
 perform public.fl_production('personalizations.lock',buyer,jsonb_build_object('order_id',free_oid));
 perform public.fl_production('personalizations.lock',buyer,jsonb_build_object('order_id',free_oid));
 perform pg_temp.assert_ok((select count(*)=1 from foreverlink_private.free_reservations where order_id=free_oid and status='reserved'),'free reservation replay exactly once');
 for i in 1..3 loop
   r:=public.fl_production('orders.draft',buyer,jsonb_build_object('product_id','xxx3','request_key','production-free-limit-'||i,'delivery',jsonb_build_object('email','lifecycle-buyer@example.invalid')));
   extra_oid:=(r->'order'->>'id')::uuid;
   -- A draft from an earlier date cannot reserve an earlier day's allowance.
   update foreverlink_private.orders set created_at=now()-interval '5 days' where id=extra_oid;
   perform public.fl_production('personalizations.update',buyer,jsonb_build_object('order_id',extra_oid,'schema_version',1,'data','{"recipient":"Test","sender":"Test","message":"Synthetic allowance check"}'::jsonb));
   if i<3 then
     perform public.fl_production('personalizations.lock',buyer,jsonb_build_object('order_id',extra_oid));
     perform pg_temp.assert_ok((select request_date=(clock_timestamp() at time zone 'Asia/Kolkata')::date from foreverlink_private.free_reservations where order_id=extra_oid),'submission date owns allowance, never stale draft date');
   else
     perform pg_temp.expect_domain(format('select public.fl_production(''personalizations.lock'',%L,''{"order_id":"%s"}'')',buyer,extra_oid),'fourth daily free submission rejected');
   end if;
 end loop;
 -- Cancellation waits until every signed upload URL has expired, avoiding
 -- six failed retries before a two-hour upload capability closes.
 r:=public.fl_production('uploads.prepare',buyer,jsonb_build_object('order_id',extra_oid,'filename','pending.png','content_type','image/png','size_bytes',16));
 upload_id:=(r->'upload'->>'id')::uuid;
 perform public.fl_production('orders.cancel',buyer,jsonb_build_object('order_id',extra_oid));
 perform pg_temp.assert_ok((select j.available_at>=u.upload_expires_at from foreverlink_private.jobs j join foreverlink_private.uploads u on u.order_id=j.order_id where j.dedupe_key='delete:'||extra_oid and u.id=upload_id),'cancelled cleanup scheduled after live upload capability');
 perform pg_temp.assert_ok((select hosting_hours=24 and hosting_months is null and released_at is null from foreverlink_private.orders where id=free_oid),'free entitlement exactly24h and clock stopped');
 perform pg_temp.expect_domain(format('select foreverlink_private.release_order(%L,null,''test-renderer-v1'')',free_oid),'free gift requires actual renderer evidence');
 -- Trusted renderer evidence fixture exercises dormant release boundary.
 insert into storage.objects(bucket_id,name,metadata) values('foreverlink-artifacts','orders/'||free_oid||'/artifact/index.html','{"size":10,"mimetype":"text/html"}');
 insert into foreverlink_private.artifacts(order_id,output_bucket,output_path,renderer_version,generated_at) values(free_oid,'foreverlink-artifacts','orders/'||free_oid||'/artifact/index.html','test-renderer-v1',now());
 perform foreverlink_private.release_order(free_oid,null,'test-renderer-v1');
 perform pg_temp.assert_ok((select expires_at=released_at+interval '24 hours' and retention_until=expires_at and delivered_at is null from foreverlink_private.orders where id=free_oid),'free hosting starts at release for exactly24h, delivery distinct');
 perform pg_temp.expect_domain(format('update foreverlink_private.orders set expires_at=expires_at+interval ''1 hour'' where id=%L',free_oid),'hosting cannot drift from release snapshot');
 insert into foreverlink_private.payments(order_id,payer_id,purpose,amount_minor,currency,status,provider_payment_id) select id,buyer,'purchase',amount_minor,currency,'captured','synthetic-test-payment' from foreverlink_private.orders where id=oid;
 insert into storage.objects(bucket_id,name,metadata) values('foreverlink-artifacts','orders/'||oid||'/artifact/index.html','{"size":10,"mimetype":"text/html"}');
 insert into foreverlink_private.artifacts(order_id,output_bucket,output_path,renderer_version,generated_at) values(oid,'foreverlink-artifacts','orders/'||oid||'/artifact/index.html','test-renderer-v1',now());
 perform foreverlink_private.release_order(oid,null,'test-renderer-v1');
 perform pg_temp.assert_ok((select expires_at=released_at+interval '2 months' and retention_until=expires_at+interval '7 days' from foreverlink_private.orders where id=oid),'paid hosting uses snapshot months and private seven-day grace');
 r:=public.fl_production('transfers.create',buyer,jsonb_build_object('order_id',oid,'_code_hash',code_hash));
 perform pg_temp.assert_ok(r->'transfer'->>'expires_at' is not null and not (r::text like '%'||code_hash||'%'),'transfer secret hash never projected');
 perform public.fl_production('transfers.redeem',other_user,jsonb_build_object('_code_hash',code_hash));
 perform pg_temp.expect_domain(format('select public.fl_production(''transfers.redeem'',%L,''{"_code_hash":"%s"}'')',buyer,code_hash),'transfer consumed once');
 perform pg_temp.expect_domain(format('select public.fl_production(''personalizations.get'',%L,''{"order_id":"%s"}'')',buyer,oid),'previous owner loses content control');
 insert into foreverlink_private.order_transfer_codes(order_id,code_hash,purpose) values(oid,repeat('b',64),'initial_guest');
 perform pg_temp.expect_domain(format('select public.fl_production(''transfers.redeem'',%L,''{"_code_hash":"%s"}'')',buyer,repeat('b',64)),'guest claim code cannot impersonate an ownership-transfer code');
 perform pg_temp.assert_ok((select purchaser_id=buyer and current_owner_id=other_user from foreverlink_private.orders where id=oid),'transfer preserves original purchaser');
 r:=public.fl_production('orders.get',buyer,jsonb_build_object('order_id',oid));
 perform pg_temp.assert_ok(r->'order'->>'role'='purchaser' and not (r::text like '%Synthetic private%'),'purchaser retains history without content');
 r:=public.fl_production('custom.create',buyer,'{"request_key":"production-custom-intake","terms_version":"2026-11-09","accepted":true,"brief":"A private custom request"}');
 t:=r->'ticket';
 perform pg_temp.assert_ok(t->>'order_id' is null,'custom intake exists before order');
 perform public.fl_production('admin.custom.quote',admin_user,jsonb_build_object('ticket_id',t->>'id','scope','Synthetic custom scope','revision_terms','Agreed synthetic revision terms','amount_minor',10000,'currency','INR','hosting_months',9));
 perform pg_temp.expect_domain(format('select public.fl_production(''custom.accept_quote'',%L,''{"ticket_id":"%s","quote_version":1}'')',admin_user,t->>'id'),'admin cannot accept quote for customer');
 perform pg_temp.expect_domain(format('select public.fl_production(''custom.accept_quote'',%L,''{"ticket_id":"%s","quote_version":0}'')',buyer,t->>'id'),'stale unseen quote version rejected');
 r:=public.fl_production('custom.accept_quote',buyer,jsonb_build_object('ticket_id',t->>'id','quote_version',1));
 perform pg_temp.assert_ok(r->'ticket'->>'quote_accepted_at' is not null and (r->'ticket'->>'hosting_months')::int=9,'customer accepts versioned quote and sees hosting snapshot');
 perform pg_temp.expect_domain(format('select public.fl_production(''admin.custom.start'',%L,''{"ticket_id":"%s"}'')',admin_user,t->>'id'),'quote is not paid money');
 perform public.fl_production('custom.cancel',buyer,jsonb_build_object('ticket_id',t->>'id','reason','Withdraw synthetic request'));
 -- A strong initial guest capability may still associate purchase history
 -- after physical content deletion, without restoring gift ownership/access.
 insert into foreverlink_private.orders(product_id,product_title,template_key,kind,request_subject,request_key,guest_hash,amount_minor,currency,status,hosting_months,content_cleanup_started_at,content_deleted_at)
 values('xxx2','Synthetic deleted guest order','melody-secret','paid','guest:'||repeat('c',64),'guest-history-claim',repeat('d',64),6900,'INR','PAYMENT_PENDING',6,now(),now()) returning id into fid;
 r:=public.fl_production('guest.claim',buyer,jsonb_build_object('order_id',fid,'_guest_hash',repeat('d',64)));
 perform pg_temp.assert_ok((select purchaser_id=buyer and current_owner_id is null and guest_hash is null and content_deleted_at is not null from foreverlink_private.orders where id=fid),'deleted guest claim restores history only');
 perform public.fl_production('reviews.eligible',buyer,'{}');
 -- Expired content cleanup: no uploaded object is deleted by SQL; worker must do that.
 insert into foreverlink_private.orders(product_id,product_title,template_key,kind,purchaser_id,current_owner_id,request_subject,request_key,amount_minor,currency,status,hosting_hours,fulfilment_status,ready_at,released_at,expires_at,retention_until)
 values('xxx3','Synthetic expired gift','hold-me-close','free',buyer,buyer,'test-expired','expired-cleanup-test',0,'INR','READY',24,'released',now()-interval '3 days',now()-interval '3 days',now()-interval '2 days',now()-interval '2 days') returning id into due_oid;
 insert into foreverlink_private.personalizations(order_id,data,locked_at) values(due_oid,'{"recipient":"Test","sender":"Test","message":"Secret expired data"}',now()-interval '3 days');
 -- Worker dispatch fence covers ambiguous network outcomes, without any send.
 r:=public.fl_production('jobs.claim',null,'{"limit":50}');
 select value into lease from jsonb_array_elements(r->'jobs') where value->>'order_id'=free_oid::text and value->>'kind'='notification.gift_ready';
 perform pg_temp.assert_ok(lease is not null,'release queues one real notification command');
 r:=public.fl_production('jobs.prepare',null,jsonb_build_object('job_id',lease->>'id','lease_token',lease->>'lease_token'));
 perform pg_temp.assert_ok(r->>'delivery_attempt_id' is not null and r->'delivery'->>'destination'='lifecycle-buyer@example.invalid','attempt records destination before network I/O');
 perform pg_temp.expect_domain(format('select public.fl_production(''jobs.finish'',null,''{"job_id":"%s","lease_token":"%s","success":true,"provider_reference":"synthetic-ref","accepted_at":"%s"}'')',lease->>'id',lease->>'lease_token',clock_timestamp()),'success before dispatch is rejected');
 perform public.fl_production('jobs.dispatch',null,jsonb_build_object('job_id',lease->>'id','lease_token',lease->>'lease_token'));
 perform public.fl_production('jobs.finish',null,jsonb_build_object('job_id',lease->>'id','lease_token',lease->>'lease_token','success',false,'_uncertain',true,'error','Synthetic network ambiguity'));
 perform pg_temp.expect_domain(format('select public.fl_production(''admin.jobs.retry'',%L,''{"job_id":"%s"}'')',admin_user,lease->>'id'),'ambiguous sends require reconciliation before retry');
 perform pg_temp.assert_ok((select delivered_at is null from foreverlink_private.orders where id=free_oid),'uncertain provider outcome does not mark delivery');
 perform public.fl_production('jobs.schedule');
 r:=public.fl_production('jobs.claim',null,'{"limit":50}');
 select value into lease from jsonb_array_elements(r->'jobs') where value->>'order_id'=due_oid::text;
 perform pg_temp.assert_ok(lease is not null,'expired content job is durable and leased');
 perform pg_temp.expect_domain(format('select public.fl_production(''jobs.prepare'',null,''{"job_id":"%s","lease_token":"00000000-0000-0000-0000-000000000000"}'')',lease->>'id'),'wrong lease token denied');
 r:=public.fl_production('jobs.prepare',null,jsonb_build_object('job_id',lease->>'id','lease_token',lease->>'lease_token'));
 perform pg_temp.assert_ok(jsonb_array_length(r->'paths')=0,'empty content cleanup has no phantom storage paths');
 perform pg_temp.expect_domain(format('update foreverlink_private.orders set current_owner_id=%L where id=%L',other_user,due_oid),'cleanup fence prevents transfer race');
 perform public.fl_production('jobs.finish',null,jsonb_build_object('job_id',lease->>'id','lease_token',lease->>'lease_token','success',true));
 perform pg_temp.assert_ok((select content_deleted_at is not null from foreverlink_private.orders where id=due_oid),'content cleanup recorded only after worker finish');
 perform pg_temp.assert_ok((select data='{}'::jsonb and pin_hash is null from foreverlink_private.personalizations where order_id=due_oid),'private content purged');
 perform pg_temp.expect_domain(format('select public.fl_production(''admin.jobs.retry'',%L,''{"job_id":"%s"}'')',admin_user,lease->>'id'),'successful jobs cannot be replayed');
end $$;
select 'production lifecycle behavioral checks passed' as result;
rollback;
