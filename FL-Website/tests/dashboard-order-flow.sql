-- Run only on the isolated local Supabase stack, after the delivery-flow
-- migration. Synthetic ledger/receipt facts never contact a provider; rollback
-- removes all fixtures and restores any jobs claimed while exercising the RPC.
begin;
create function pg_temp.assert_flow(ok boolean,label text) returns void language plpgsql as $$
begin if ok is distinct from true then raise exception 'Assertion failed: %',label; end if; end $$;
create function pg_temp.reject_flow(statement text,label text) returns void language plpgsql as $$
begin
 begin execute statement; exception when sqlstate 'P0001' then return; end;
 raise exception 'Expected domain rejection: %',label;
end $$;
create function pg_temp.flow_order(buyer uuid,paid timestamptz default null) returns uuid language plpgsql as $$
declare oid uuid;
begin
 insert into foreverlink_private.orders(product_id,product_title,template_key,template_version,kind,purchaser_id,current_owner_id,
  request_subject,request_key,amount_minor,currency,status,hosting_months,original_delivery,operational_delivery,paid_at)
 values('xxx2','Melody Secret','melody-secret',2,'paid',buyer,buyer,'dashboard-flow-fixture',gen_random_uuid()::text,
  6900,'INR',case when paid is null then 'PAYMENT_PENDING' else 'PAID' end,6,'{"email":"flow@example.invalid"}','{"email":"flow@example.invalid"}',paid) returning id into oid;
 insert into foreverlink_private.personalizations(order_id,schema_version,data,locked_at,submitted_at)
 values(oid,2,'{"recipient":"Alex","message":"A private fixture.","music":[]}',case when paid is not null then now() end,case when paid is not null then now() end);
 if paid is not null then
  update foreverlink_private.orders set fulfilment_status='submitted' where id=oid;
  insert into foreverlink_private.payments(order_id,payer_id,purpose,amount_minor,currency,status,provider_mode,provider_key_id,provider_account_id,provider_payment_id,paid_at)
  values(oid,buyer,'purchase',6900,'INR','captured','live','rzp_live_FlowFixture','acc_FlowFixture','pay_Flow'||replace(oid::text,'-',''),paid);
 end if;
 return oid;
end $$;
do $$
declare buyer uuid; early uuid; preparing uuid; due uuid; draft uuid; guest uuid; unsafe uuid;
 jid uuid; lease uuid; r jsonb; p jsonb; state text; pid uuid; confirmed timestamptz; run_count bigint; worker_hash text;
begin
 perform pg_temp.assert_flow(exists(select 1 from foreverlink_private.local_environment where singleton and enabled),'isolated local marker');
 select id into buyer from auth.users where email='local.buyer@example.test';
 perform pg_temp.assert_flow(buyer is not null,'local buyer fixture');
 early:=pg_temp.flow_order(buyer,clock_timestamp());
 perform pg_temp.assert_flow(not foreverlink_private.hold_job_ready(early),'paid work is not claimed during the first three minutes');
 r:=public.fl_gift('gifts.prepare',buyer,jsonb_build_object('order_id',early));
 perform pg_temp.assert_flow((r->>'prepared')::boolean and not (r->>'released')::boolean,'old clients can privately prepare but cannot release early');
 perform pg_temp.reject_flow(format('select foreverlink_private.release_order(%L,null,''melody-secret/2'')',early),'direct release cannot bypass preparation');

 preparing:=pg_temp.flow_order(buyer,clock_timestamp()-interval '4 minutes');
 perform pg_temp.assert_flow(foreverlink_private.hold_job_ready(preparing),'preparation can release after three minutes');
 r:=public.fl_gift('gifts.prepare',buyer,jsonb_build_object('order_id',preparing));
 perform pg_temp.assert_flow((r->>'released')::boolean,'gift releases during the delivery window');
 select j.id,o.paid_at into jid,confirmed from foreverlink_private.jobs j join foreverlink_private.orders o on o.id=j.order_id
  where j.order_id=preparing and j.kind='notification.gift_ready' and j.payload->>'channel'='email';
 perform pg_temp.assert_flow((select available_at>=confirmed+interval '5 minutes' from foreverlink_private.jobs where id=jid),'initial email has a durable five-minute not-before time');
 r:=public.fl_production('jobs.claim',null,'{"limit":50,"_notification_channels":["email"]}');
 perform pg_temp.assert_flow(not exists(select 1 from jsonb_array_elements(r->'jobs') item where item->>'id'=jid::text),'early email is not claimed or charged an attempt');
 perform pg_temp.assert_flow((select attempts=0 from foreverlink_private.jobs where id=jid),'waiting does not consume a retry');
 perform pg_temp.reject_flow(format('select public.fl_production(''jobs.prepare'',null,%L::jsonb)',jsonb_build_object('job_id',jid,'lease_token',gen_random_uuid())::text),'direct preparation cannot bypass delivery deadline');
 perform pg_temp.reject_flow(format('select public.fl_production(''jobs.dispatch'',null,%L::jsonb)',jsonb_build_object('job_id',jid,'lease_token',gen_random_uuid())::text),'direct dispatch cannot bypass delivery deadline');

 due:=pg_temp.flow_order(buyer,clock_timestamp()-interval '6 minutes');
 perform public.fl_gift('gifts.prepare',buyer,jsonb_build_object('order_id',due));
 select id into jid from foreverlink_private.jobs where order_id=due and kind='notification.gift_ready' and payload->>'channel'='email';
 r:=public.fl_production('jobs.claim',null,'{"limit":50,"_notification_channels":["email"]}');
 select (item->>'lease_token')::uuid into lease from jsonb_array_elements(r->'jobs') item where item->>'id'=jid::text;
 perform pg_temp.assert_flow(lease is not null,'due email can be claimed');
 p:=jsonb_build_object('job_id',jid,'lease_token',lease);
 r:=public.fl_production('jobs.prepare',null,p||'{"_message_template":{"version":"gift-link-v1"}}');
 perform pg_temp.assert_flow(r->'delivery'->>'channel'='email','due email gets the existing versioned provider preparation');
 perform public.fl_production('jobs.dispatch',null,p);
 perform public.fl_production('jobs.finish',null,p||jsonb_build_object('success',true,'provider_reference','flow-delivery-fixture','accepted_at',clock_timestamp()));
 perform pg_temp.assert_flow((select delivered_at is null from foreverlink_private.orders where id=due),'elapsed time and provider acceptance never fabricate delivery');
 perform public.fl_delivery('notification.receipt',null,jsonb_build_object('channel','email','provider_reference','flow-delivery-fixture','event_id','flow-delivered','event_type','delivered','occurred_at',to_char(clock_timestamp() at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"')));
 perform pg_temp.assert_flow((select delivered_at is not null and fulfilment_status='delivered' from foreverlink_private.orders where id=due),'verified receipt establishes delivery');

 draft:=pg_temp.flow_order(buyer);
 perform public.fl_production('orders.cancel',buyer,jsonb_build_object('order_id',draft));
 perform public.fl_production('orders.cancel',buyer,jsonb_build_object('order_id',draft));
 r:=public.fl_production('orders.list',buyer,'{}');
 perform pg_temp.assert_flow(not exists(select 1 from jsonb_array_elements(r->'orders') item where item->>'id'=draft::text),'deletion is idempotent and removes only the unpaid draft from account results');
 perform pg_temp.assert_flow((select status='CANCELLED' from foreverlink_private.orders where id=draft),'draft deletion retains lifecycle history');
 guest:=pg_temp.flow_order(null);
 update foreverlink_private.orders set guest_hash=repeat('c',64) where id=guest;
 perform pg_temp.reject_flow(format('select public.fl_production(''orders.cancel'',null,%L::jsonb)',jsonb_build_object('order_id',guest,'_guest_hash',repeat('d',64))::text),'different guest cannot delete a draft');
 perform public.fl_production('orders.cancel',null,jsonb_build_object('order_id',guest,'_guest_hash',repeat('c',64)));
 perform pg_temp.assert_flow((select status='CANCELLED' from foreverlink_private.orders where id=guest),'same-device guest capability can delete its unpaid draft');

 foreach state in array array['creating','unknown','authorized','captured','provider_order','provider_failed'] loop
  unsafe:=pg_temp.flow_order(buyer);
  insert into foreverlink_private.payments(order_id,payer_id,purpose,amount_minor,currency,status,provider_mode,setup_state,provider_order_id)
  values(unsafe,buyer,'purchase',6900,'INR',case when state in ('authorized','captured') then state when state='provider_failed' then 'failed' else 'created' end,'live',
   case when state in ('creating','unknown') then state else 'ready' end,case when state in ('provider_order','provider_failed') then 'order_Flow'||replace(unsafe::text,'-','') end);
  perform pg_temp.reject_flow(format('select public.fl_production(''orders.cancel'',%L,%L::jsonb)',buyer,jsonb_build_object('order_id',unsafe)::text),'potentially charged draft cannot be deleted: '||state);
  perform pg_temp.assert_flow((select status<>'CANCELLED' from foreverlink_private.orders where id=unsafe),'payment-protected draft remains available: '||state);
 end loop;
 draft:=pg_temp.flow_order(buyer);
 insert into foreverlink_private.payments(order_id,payer_id,purpose,amount_minor,currency,status,setup_state)
 values(draft,buyer,'purchase',6900,'INR','failed','failed');
 perform public.fl_production('orders.cancel',buyer,jsonb_build_object('order_id',draft));
 perform pg_temp.assert_flow((select status='CANCELLED' from foreverlink_private.orders where id=draft),'definitely failed unbound provider setup can be deleted');
 -- A scheduler tick with no due work must not queue an Edge invocation. Moving
 -- pending fixtures forward and the synthetic in-flight row are rolled back.
 update foreverlink_private.jobs set available_at=clock_timestamp()+interval '1 day' where status='pending';
 select count(*) into run_count from foreverlink_private.worker_runs;
 perform pg_temp.assert_flow(foreverlink_private.invoke_due_gift_worker() is null,'empty due-only tick does not invoke the worker');
 perform pg_temp.assert_flow((select count(*)=run_count from foreverlink_private.worker_runs),'empty tick creates no HTTP request record');
 insert into foreverlink_private.worker_runs(request_id) values(-987654321);
 select token_hash into worker_hash from foreverlink_private.worker_credentials where singleton;
 perform pg_temp.assert_flow(foreverlink_private.invoke_worker() is null,'overlapping schedule cannot supersede an in-flight worker request');
 perform pg_temp.assert_flow((select token_hash=worker_hash from foreverlink_private.worker_credentials where singleton),'in-flight worker credential is not rotated');
 perform pg_temp.assert_flow(not has_function_privilege('anon','public.fl_production(text,uuid,jsonb)','EXECUTE') and not has_function_privilege('authenticated','foreverlink_private.invoke_due_gift_worker()','EXECUTE'),'new functions preserve service boundaries');
end $$;
rollback;
