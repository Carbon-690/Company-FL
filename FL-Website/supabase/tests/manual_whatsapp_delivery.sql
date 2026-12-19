-- Exercise the retained legacy free WhatsApp contract through its pre-queue entry point.
-- Local synthetic rollback-only contract. No messages or provider calls.
begin;
create function pg_temp.assert_ok(ok boolean,label text) returns void language plpgsql as $$ begin if ok is distinct from true then raise exception 'Assertion failed: %',label; end if; end $$;
create function pg_temp.expect_domain(statement text,label text) returns void language plpgsql as $$ begin begin execute statement; exception when sqlstate 'P0001' then return; end; raise exception 'Expected domain rejection: %',label; end $$;
insert into auth.users(id,instance_id,aud,role,email,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,is_anonymous,created_at,updated_at) values
 ('f4960000-0000-4000-8000-000000000001','00000000-0000-0000-0000-000000000000','authenticated','authenticated','manual-buyer@example.invalid',now(),'{}','{}',false,now(),now()),
 ('f4960000-0000-4000-8000-000000000002','00000000-0000-0000-0000-000000000000','authenticated','authenticated','manual-admin@example.invalid',now(),'{}','{}',false,now(),now());
insert into foreverlink_private.admin_users(user_id,enabled) values('f4960000-0000-4000-8000-000000000002',true);
do $$
declare buyer uuid:='f4960000-0000-4000-8000-000000000001'; admin_id uuid:='f4960000-0000-4000-8000-000000000002';
 oid uuid; jid uuid; old_jid uuid; email_jid uuid; test_oid uuid; expired_oid uuid; lease uuid:=gen_random_uuid(); ids uuid[]:='{}'; i integer; r jsonb; link text; sent_at timestamptz; old_expiry timestamptz;
begin
 update foreverlink_private.settings set registered_free_enabled=true where singleton;
 update foreverlink_private.template_releases set enabled=true,verified_at=now() where template_key='hold-me-close' and template_version=2;
 r:=public.fl_production_before_whatsapp_queue('orders.draft',buyer,'{"product_id":"xxx3","request_key":"manual-delivery-draft","delivery":{"email":"recipient@example.invalid","whatsapp":"+919876543210"}}');
 oid:=(r->'order'->>'id')::uuid;
 for i in 1..3 loop
  ids:=array_append(ids,gen_random_uuid());
  insert into foreverlink_private.uploads(id,order_id,path,filename,content_type,size_bytes,status,verified_at) values(ids[i],oid,'orders/'||oid||'/'||ids[i],'fixture.jpg','image/jpeg',32,'ready',now());
 end loop;
 perform public.fl_production('personalizations.update',buyer,jsonb_build_object('order_id',oid,'schema_version',2,'data',jsonb_build_object('recipient','Alex','sender','Sam','message','Synthetic gift','final_message','Together','photos',to_jsonb(ids),'music',null)));
 perform public.fl_production_before_whatsapp_queue('personalizations.lock',buyer,jsonb_build_object('order_id',oid));
 perform public.fl_gift('gifts.prepare',buyer,jsonb_build_object('order_id',oid));
 r:=public.fl_gift('gifts.link',buyer,jsonb_build_object('order_id',oid));link:=r->>'url';
 select expires_at into old_expiry from foreverlink_private.orders where id=oid;
 select id into jid from foreverlink_private.jobs where order_id=oid and kind='notification.gift_ready' and payload->>'channel'='whatsapp';old_jid:=jid;
 select id into email_jid from foreverlink_private.jobs where order_id=oid and kind='notification.gift_ready' and payload->>'channel'='email';
 perform pg_temp.assert_ok((select status='pending' from foreverlink_private.jobs where id=jid),'manual request does not wait for Cloud API opt-in');
 update foreverlink_private.jobs set status='running',lease_token=lease,lease_until=clock_timestamp()+interval '5 minutes',attempts=1 where id=jid;
 r:=public.fl_production('jobs.prepare',null,jsonb_build_object('job_id',jid,'lease_token',lease,'_message_template',jsonb_build_object('version','manual-whatsapp-v1')));
 perform pg_temp.assert_ok(r->'delivery'->>'channel'='email' and r->'delivery'->>'destination'='mail-admin@foreverlink.online' and r->'delivery'->>'whatsapp_destination'='+919876543210','request email targets fixed operator inbox and binds recipient phone');
 perform pg_temp.assert_ok(r->'delivery'->>'gift_url'=link and r->'delivery'->>'recipient_name'='Alex' and r->'delivery'->>'sender_name'='Sam' and nullif(r->'delivery'->>'gift_title','') is not null,'request contains released link and frozen gift details');
 perform pg_temp.assert_ok((select channel='email' and destination_snapshot->>'destination'='mail-admin@foreverlink.online' from foreverlink_private.delivery_attempts where job_id=jid),'actual transport records email');
 perform pg_temp.assert_ok(not exists(select 1 from foreverlink_private.jobs where order_id=oid and (payload::text||delivery_binding::text) like '%'||split_part(link,'#gift=',2)||'%'),'raw gift token stays out of queue');
 perform pg_temp.expect_domain(format('select public.fl_production(''admin.delivery.mark_sent'',%L,%L::jsonb)',buyer,jsonb_build_object('job_id',jid)::text),'purchaser cannot mark manual send');
 perform pg_temp.expect_domain(format('select public.fl_production(''admin.delivery.mark_sent'',%L,%L::jsonb)',admin_id,jsonb_build_object('job_id',jid)::text),'unaccepted request cannot be marked sent');
 perform public.fl_production('jobs.dispatch',null,jsonb_build_object('job_id',jid,'lease_token',lease));
 perform public.fl_production('jobs.finish',null,jsonb_build_object('job_id',jid,'lease_token',lease,'success',true,'provider_reference','manual-request-mail','accepted_at',clock_timestamp()));
 perform public.fl_delivery('notification.receipt',null,jsonb_build_object('event_id','manual-mail-delivered','channel','email','provider_reference','manual-request-mail','event_type','delivered','occurred_at',clock_timestamp()));
 r:=public.fl_production('orders.get',buyer,jsonb_build_object('order_id',oid));
 perform pg_temp.assert_ok((select delivered_at is null from foreverlink_private.orders where id=oid),'operator email receipt never marks gift delivered');
 perform pg_temp.assert_ok(exists(select 1 from jsonb_array_elements(r->'order'->'delivery_status') c where c->>'channel'='whatsapp' and c->>'status'='awaiting_manual_delivery' and c->>'delivered_at' is null and c->>'accepted_at' is null),'customer sees manual work pending without invented WhatsApp receipts');
 perform pg_temp.expect_domain(format('select public.fl_production(''delivery.resend'',%L,%L::jsonb)',buyer,jsonb_build_object('order_id',oid,'channel','whatsapp','request_key','duplicate-pending-manual')::text),'pending manual work cannot create duplicate operator requests');
 r:=public.fl_production('admin.delivery.mark_sent',admin_id,jsonb_build_object('job_id',jid));
 select manual_sent_at into sent_at from foreverlink_private.jobs where id=jid;
 perform pg_temp.assert_ok(sent_at is not null and r->>'marked_sent'='true','admin records manual send');
 perform public.fl_production('admin.delivery.mark_sent',admin_id,jsonb_build_object('job_id',jid));
 perform pg_temp.assert_ok((select manual_sent_at=sent_at and manual_sent_by=admin_id from foreverlink_private.jobs where id=jid) and (select count(*)=1 from foreverlink_private.admin_activity where action='admin.delivery.mark_sent' and target_id=jid::text),'mark sent replay preserves one audit fact');
 r:=public.fl_production('orders.get',buyer,jsonb_build_object('order_id',oid));
 perform pg_temp.assert_ok(exists(select 1 from jsonb_array_elements(r->'order'->'delivery_status') c where c->>'channel'='whatsapp' and c->>'status'='manually_sent' and c->>'manual_sent_at' is not null and c->>'delivered_at' is null),'manual send remains separate from confirmed delivery');
 perform pg_temp.expect_domain(format('select public.fl_production(''admin.delivery.mark_sent'',%L,%L::jsonb)',admin_id,jsonb_build_object('job_id',email_jid)::text),'ordinary email cannot be manually marked WhatsApp sent');
 perform public.fl_production_before_whatsapp_queue('delivery.resend',buyer,jsonb_build_object('order_id',oid,'channel','whatsapp','request_key','manual-idempotent-resend'));
 select id into jid from foreverlink_private.jobs where dedupe_key='gift-resend:'||oid||':manual-idempotent-resend';
 update foreverlink_private.jobs set status='running',lease_token=lease,lease_until=clock_timestamp()+interval '5 minutes',attempts=1 where id=jid;
 perform public.fl_production('jobs.prepare',null,jsonb_build_object('job_id',jid,'lease_token',lease,'_message_template',jsonb_build_object('version','manual-whatsapp-v1')));
 perform public.fl_production('jobs.dispatch',null,jsonb_build_object('job_id',jid,'lease_token',lease));
 perform public.fl_production('jobs.finish',null,jsonb_build_object('job_id',jid,'lease_token',lease,'success',true,'provider_reference','manual-idempotent-mail','accepted_at',clock_timestamp()));
 r:=public.fl_production_before_whatsapp_queue('delivery.resend',buyer,jsonb_build_object('order_id',oid,'channel','whatsapp','request_key','manual-idempotent-resend'));
 perform pg_temp.assert_ok(r->>'duplicate'='true','request replay stays idempotent after the worker accepts its email');
 perform public.fl_delivery('notification.receipt',null,jsonb_build_object('event_id','manual-mail-failed','channel','email','provider_reference','manual-idempotent-mail','event_type','failed','occurred_at',clock_timestamp()));
 r:=public.fl_production_before_whatsapp_queue('delivery.resend',buyer,jsonb_build_object('order_id',oid,'channel','whatsapp','request_key','manual-recover-bounce'));
 perform pg_temp.assert_ok(r->>'reason'='cooldown' and r->>'queued'='false','a bounce does not bypass the resend cooldown');
 -- Age only these rollback fixtures to simulate consecutive resend windows.
 update foreverlink_private.delivery_requests set created_at=created_at-interval '11 minutes' where order_id=oid and is_resend;
 r:=public.fl_production_before_whatsapp_queue('delivery.resend',buyer,jsonb_build_object('order_id',oid,'channel','whatsapp','request_key','manual-recover-bounce'));
 perform pg_temp.assert_ok(r->>'queued'='true','failed operator email allows an explicit replacement request');
 update foreverlink_private.delivery_requests set created_at=created_at-interval '11 minutes' where order_id=oid and is_resend;
 perform public.fl_production_before_whatsapp_queue('delivery.update',buyer,jsonb_build_object('order_id',oid,'request_key','manual-phone-correction','delivery',jsonb_build_object('email','recipient@example.invalid','whatsapp','+919876543211')));
 perform pg_temp.expect_domain(format('select public.fl_production(''admin.delivery.mark_sent'',%L,%L::jsonb)',admin_id,jsonb_build_object('job_id',old_jid)::text),'stale contact revision cannot be marked sent');
 select id into jid from foreverlink_private.jobs where order_id=oid and payload->>'channel'='whatsapp' and (delivery_binding->>'revision')::integer=2;
 update foreverlink_private.jobs set status='running',lease_token=lease,lease_until=clock_timestamp()+interval '5 minutes',attempts=1 where id=jid;
 r:=public.fl_production('jobs.prepare',null,jsonb_build_object('job_id',jid,'lease_token',lease,'_message_template',jsonb_build_object('version','manual-whatsapp-v1')));
 perform pg_temp.assert_ok(r->'delivery'->>'gift_url'=link and r->'delivery'->>'whatsapp_destination'='+919876543211' and (select expires_at=old_expiry from foreverlink_private.orders where id=oid),'contact correction preserves link and hosting, binds new phone');
 perform public.fl_production('jobs.dispatch',null,jsonb_build_object('job_id',jid,'lease_token',lease));
 perform public.fl_production('jobs.finish',null,jsonb_build_object('job_id',jid,'lease_token',lease,'success',true,'provider_reference','manual-corrected-mail','accepted_at',clock_timestamp()));
 update foreverlink_private.orders set status='CANCELLED' where id=oid;
 perform pg_temp.expect_domain(format('select public.fl_production(''admin.delivery.mark_sent'',%L,%L::jsonb)',admin_id,jsonb_build_object('job_id',jid)::text),'revoked gift cannot be marked newly sent');
 r:=public.fl_operations('admin.operations',admin_id,'{}');
 perform pg_temp.assert_ok(exists(select 1 from jsonb_array_elements(r->'jobs') j where j->>'id'=old_jid::text and j->>'delivery_mode'='manual_whatsapp' and j->>'manual_sent_at' is not null),'admin projection includes manual completion without gift tokens');
 perform pg_temp.assert_ok(r::text not like '%'||split_part(link,'#gift=',2)||'%','admin job projection excludes raw gift token');
 insert into foreverlink_private.orders(product_id,product_title,template_key,template_version,kind,purchaser_id,current_owner_id,request_subject,request_key,amount_minor,currency,status,hosting_hours,fulfilment_status,ready_at,released_at,expires_at,retention_until,operational_delivery)
 values('xxx3','Expired fixture','hold-me-close',2,'free',buyer,buyer,'manual-expired','manual-expired',0,'INR','READY',24,'released',now()-interval '2 days',now()-interval '2 days',now()-interval '1 day',now()-interval '1 day','{"whatsapp":"+919876543210"}') returning id into expired_oid;
 insert into foreverlink_private.jobs(kind,order_id,dedupe_key,payload,status,lease_token,lease_until,attempts) values('notification.gift_ready',expired_oid,'manual-expired:'||expired_oid,'{"channel":"whatsapp"}','running',lease,clock_timestamp()+interval '5 minutes',1) returning id into jid;
 perform pg_temp.expect_domain(format('select public.fl_production(''jobs.prepare'',null,%L::jsonb)',jsonb_build_object('job_id',jid,'lease_token',lease,'_message_template',jsonb_build_object('version','manual-whatsapp-v1'))::text),'expired gift cannot prepare manual delivery');
 perform pg_temp.expect_domain(format('select public.fl_production(''admin.delivery.mark_sent'',%L,%L::jsonb)',admin_id,jsonb_build_object('job_id',jid)::text),'expired gift cannot be marked newly sent');
 insert into foreverlink_private.orders(product_id,product_title,template_key,template_version,kind,purchaser_id,current_owner_id,request_subject,request_key,amount_minor,currency,status,hosting_months,payment_mode,fulfilment_status,operational_delivery)
 values('xxx3','Test only','hold-me-close',2,'paid',buyer,buyer,'manual-test','manual-test',19900,'INR','PAYMENT_PENDING',6,'test','submitted','{"whatsapp":"+919876543210"}') returning id into test_oid;
 insert into foreverlink_private.jobs(kind,order_id,dedupe_key,payload,status,lease_token,lease_until,attempts) values('notification.gift_ready',test_oid,'manual-test:'||test_oid,'{"channel":"whatsapp"}','running',lease,clock_timestamp()+interval '5 minutes',1) returning id into jid;
 perform pg_temp.expect_domain(format('select public.fl_production(''jobs.prepare'',null,%L::jsonb)',jsonb_build_object('job_id',jid,'lease_token',lease,'_message_template',jsonb_build_object('version','manual-whatsapp-v1'))::text),'Test Mode cannot prepare real manual delivery');
end $$;
rollback;
