-- Exercise the retained legacy free WhatsApp contract through its pre-queue entry point.
-- Isolated, synthetic, rollback-only delivery contract. No provider network I/O.
begin;
create function pg_temp.assert_ok(ok boolean,label text) returns void language plpgsql as $$ begin if ok is distinct from true then raise exception 'Assertion failed: %',label; end if; end $$;
create function pg_temp.expect_domain(statement text,label text) returns void language plpgsql as $$ begin begin execute statement; exception when sqlstate 'P0001' then return; end; raise exception 'Expected domain rejection: %',label; end $$;
select pg_temp.assert_ok(to_regclass('foreverlink_private.delivery_revisions') is not null,'durable contact revisions exist');
select pg_temp.assert_ok(not has_function_privilege('authenticated','public.fl_production(text,uuid,jsonb)','EXECUTE'),'browser cannot call internal SQL boundary');
insert into auth.users(id,instance_id,aud,role,email,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,is_anonymous,created_at,updated_at) values
 ('f4950000-0000-4000-8000-000000000001','00000000-0000-0000-0000-000000000000','authenticated','authenticated','delivery-buyer@example.invalid',now(),'{"provider":"email"}','{}',false,now(),now()),
 ('f4950000-0000-4000-8000-000000000002','00000000-0000-0000-0000-000000000000','authenticated','authenticated','delivery-stranger@example.invalid',now(),'{"provider":"email"}','{}',false,now(),now()),
 ('f4950000-0000-4000-8000-000000000003','00000000-0000-0000-0000-000000000000','authenticated','authenticated','delivery-admin@example.invalid',now(),'{"provider":"email"}','{}',false,now(),now());
insert into foreverlink_private.admin_users(user_id,enabled) values('f4950000-0000-4000-8000-000000000003',true);
do $$
declare buyer uuid:='f4950000-0000-4000-8000-000000000001'; stranger uuid:='f4950000-0000-4000-8000-000000000002'; admin_id uuid:='f4950000-0000-4000-8000-000000000003';
 oid uuid; jid uuid; wa_jid uuid; payment_jid uuid; token_id uuid; test_oid uuid; expired_oid uuid; resend_jid uuid; lease uuid:=gen_random_uuid(); ids uuid[]:='{}'; i integer; r jsonb; first_message jsonb; link text; old_expiry timestamptz; raw_token text; revision integer;
begin
 update foreverlink_private.settings set registered_free_enabled=true where singleton;
 update foreverlink_private.template_releases set enabled=true,verified_at=now() where template_key='hold-me-close' and template_version=2;
 r:=public.fl_production_before_whatsapp_queue('orders.draft',buyer,'{"product_id":"xxx3","request_key":"delivery-contract-draft","delivery":{"email":"recipient@example.invalid","whatsapp":"+919876543210"}}');
 oid:=(r->'order'->>'id')::uuid;
 for i in 1..3 loop
  ids:=array_append(ids,gen_random_uuid());
  insert into foreverlink_private.uploads(id,order_id,path,filename,content_type,size_bytes,status,verified_at)
  values(ids[i],oid,'orders/'||oid||'/'||ids[i],'synthetic.jpg','image/jpeg',32,'ready',now());
 end loop;
 perform public.fl_production('personalizations.update',buyer,jsonb_build_object('order_id',oid,'schema_version',2,'data',jsonb_build_object('recipient','Recipient','sender','Sender','message','Synthetic private gift','final_message','Together','photos',to_jsonb(ids),'music',null)));
 perform public.fl_production_before_whatsapp_queue('personalizations.lock',buyer,jsonb_build_object('order_id',oid));
 r:=public.fl_gift('gifts.prepare',buyer,jsonb_build_object('order_id',oid));
 perform pg_temp.assert_ok((r->>'released')::boolean and (r->>'viewable')::boolean,'release is viewable before any provider acceptance');
 r:=public.fl_gift('gifts.link',buyer,jsonb_build_object('order_id',oid)); link:=r->>'url';
 select expires_at into old_expiry from foreverlink_private.orders where id=oid;
 select token_secret_id into token_id from foreverlink_private.artifacts where order_id=oid;
 select decrypted_secret into raw_token from vault.decrypted_secrets where id=token_id;
 perform pg_temp.assert_ok(link like '%#gift='||raw_token,'owner link contains existing Vault capability');
 r:=public.fl_gift('recipient.inspect',null,jsonb_build_object('_share_hash',encode(extensions.digest(raw_token,'sha256'),'hex'),'_client_hash',repeat('e',64),'_template_key','hold-me-close','_template_version',2));
 perform pg_temp.assert_ok(not coalesce((r->>'denied')::boolean,false),'recipient can inspect released gift before acceptance');
 r:=public.fl_gift('recipient.open',null,jsonb_build_object('_share_hash',encode(extensions.digest(raw_token,'sha256'),'hex'),'_epoch',r->>'epoch','_pin_hash',r->>'pin_hash','_session_hash',repeat('f',64),'_template_key','hold-me-close','_template_version',2));
 perform pg_temp.assert_ok(r->'payload'->>'message'='Synthetic private gift' and not (r?'payments') and not (r?'delivery'),'recipient opens frozen content without purchaser or financial access');
 select id into jid from foreverlink_private.jobs where order_id=oid and kind='notification.gift_ready' and payload->>'channel'='email';
 select id into wa_jid from foreverlink_private.jobs where order_id=oid and kind='notification.gift_ready' and payload->>'channel'='whatsapp';
 update foreverlink_private.jobs set status='running',lease_token=lease,lease_until=clock_timestamp()+interval '5 minutes',attempts=1 where id=jid;
 r:=public.fl_production('jobs.prepare',null,jsonb_build_object('job_id',jid,'lease_token',lease,'_message_template',jsonb_build_object('version','gift-link-v1','whatsapp_name','gift_one','whatsapp_language','en'))); first_message:=r;
 perform pg_temp.assert_ok(r->'delivery'->>'gift_url'=link and r->'delivery'->>'destination'='recipient@example.invalid','worker recovers exact link for recipient contact');
 perform pg_temp.assert_ok(not exists(select 1 from foreverlink_private.jobs where order_id=oid and (payload::text||coalesce(delivery_binding::text,'')) like '%'||raw_token||'%'),'raw capability never enters queue');
 perform public.fl_production('jobs.finish',null,jsonb_build_object('job_id',jid,'lease_token',lease,'success',false,'error','Synthetic pre-send validation failure'));
 update foreverlink_private.jobs set status='running',lease_token=lease,lease_until=clock_timestamp()+interval '5 minutes',attempts=2 where id=jid;
 r:=public.fl_production('jobs.prepare',null,jsonb_build_object('job_id',jid,'lease_token',lease,'_message_template',jsonb_build_object('version','gift-link-v1','whatsapp_name','gift_two','whatsapp_language','hi')));
 perform pg_temp.assert_ok(r->'delivery'=first_message->'delivery','safe retry freezes destination, template and gift URL');
 perform pg_temp.expect_domain(format('select public.fl_production(''jobs.prepare'',%L,%L::jsonb)',buyer,jsonb_build_object('job_id',jid,'lease_token',lease)::text),'owner cannot prepare internal messages');
 perform pg_temp.expect_domain(format('select public.fl_production(''delivery.update'',%L,%L::jsonb)',stranger,jsonb_build_object('order_id',oid,'delivery',jsonb_build_object('email','other@example.invalid'),'request_key','not-owner-update')::text),'stranger cannot change contacts');
 perform pg_temp.expect_domain(format('select public.fl_production(''admin.delivery.consent'',%L,%L::jsonb)',buyer,jsonb_build_object('order_id',oid,'evidence','Purchaser assertion')::text),'purchaser cannot establish recipient opt-in');
 update foreverlink_private.jobs set status='running',lease_token=lease,lease_until=clock_timestamp()+interval '5 minutes',attempts=1 where id=wa_jid;
 r:=public.fl_production('jobs.prepare',null,jsonb_build_object('job_id',wa_jid,'lease_token',lease,'_message_template',jsonb_build_object('version','manual-whatsapp-v1')));
 perform pg_temp.assert_ok(r->'delivery'->>'channel'='email' and r->'delivery'->>'destination'='mail-admin@foreverlink.online','WhatsApp preparation creates an internal manual delivery request');
 perform public.fl_production('jobs.dispatch',null,jsonb_build_object('job_id',jid,'lease_token',lease));
 perform public.fl_production('jobs.finish',null,jsonb_build_object('job_id',jid,'lease_token',lease,'success',false,'_uncertain',true,'error','Synthetic ambiguous provider outcome'));
 perform pg_temp.expect_domain(format('select public.fl_production(''delivery.resend'',%L,%L::jsonb)',buyer,jsonb_build_object('order_id',oid,'channel','email','request_key','blocked-resend-uncertain')::text),'ambiguous send blocks resend');
 perform pg_temp.expect_domain(format('select public.fl_production(''delivery.update'',%L,%L::jsonb)',buyer,jsonb_build_object('order_id',oid,'delivery',jsonb_build_object('email','corrected@example.invalid'),'request_key','blocked-update-uncertain')::text),'ambiguous send blocks contact correction');
 perform public.fl_production('admin.delivery.reconcile',admin_id,jsonb_build_object('job_id',jid,'outcome','accepted','provider_reference','synthetic-delivery-accepted','accepted_at',clock_timestamp(),'evidence','Verified provider accepted this logical send.'));
 r:=public.fl_production('orders.get',buyer,jsonb_build_object('order_id',oid));
 perform pg_temp.assert_ok(r->'order'->>'delivered_at' is null and exists(select 1 from jsonb_array_elements(r->'order'->'delivery_status') c where c->>'channel'='email' and c->>'status'='accepted'),'acceptance is separate from delivery');
 r:=public.fl_production_before_whatsapp_queue('delivery.update',buyer,jsonb_build_object('order_id',oid,'delivery',jsonb_build_object('email','corrected@example.invalid','whatsapp','+919876543211'),'request_key','explicit-contact-correction')); revision:=(r->'order'->>'delivery_revision')::integer;
 perform pg_temp.assert_ok(revision=2 and (select original_delivery->>'email'='recipient@example.invalid' from foreverlink_private.orders where id=oid),'explicit correction preserves original contact');
 perform pg_temp.assert_ok((select delivery_binding->>'destination'='recipient@example.invalid' from foreverlink_private.jobs where id=jid),'accepted message destination cannot drift');
 r:=public.fl_production_before_whatsapp_queue('delivery.update',buyer,jsonb_build_object('order_id',oid,'delivery',jsonb_build_object('email','corrected@example.invalid','whatsapp','+919876543211'),'request_key','explicit-contact-correction'));
 perform pg_temp.assert_ok((r->'order'->>'delivery_revision')::integer=2,'contact correction replay is idempotent');
 perform pg_temp.expect_domain(format('select public.fl_production(''admin.jobs.retry'',%L,%L::jsonb)',admin_id,jsonb_build_object('job_id',wa_jid)::text),'superseded unsent contact cannot be revived by administrator retry');
 perform pg_temp.assert_ok((select expires_at=old_expiry from foreverlink_private.orders where id=oid) and (select token_secret_id=token_id from foreverlink_private.artifacts where order_id=oid),'correction preserves hosting and stable token');
 r:=public.fl_production('orders.get',buyer,jsonb_build_object('order_id',oid));
 perform pg_temp.assert_ok(exists(select 1 from jsonb_array_elements(r->'order'->'delivery_status') c where c->>'channel'='whatsapp' and c->>'status'='queued'),'new WhatsApp number queues a fresh manual request');
 perform pg_temp.assert_ok(r::text not like '%'||raw_token||'%' and r::text not like '%recipient@example.invalid%','order status has masked destinations without gift token or old recipient contact');
 perform pg_temp.assert_ok(exists(select 1 from jsonb_array_elements(r->'order'->'delivery_status') c where c->>'destination_masked'='c***@example.invalid' and not c?'destination'),'customer channel status stays masked');
 r:=public.fl_production('admin.overview',admin_id,'{}');
 perform pg_temp.assert_ok(exists(select 1 from jsonb_array_elements(r->'orders') o where o->>'id'=oid::text and o->'delivery'->>'email'='corrected@example.invalid' and o->'delivery'->>'whatsapp'='+919876543211'),'admin order shows current contacts');
 select id into resend_jid from foreverlink_private.jobs where order_id=oid and kind='notification.gift_ready' and payload->>'channel'='email' and (delivery_binding->>'revision')::integer=2;
 update foreverlink_private.jobs set status='running',lease_token=lease,lease_until=clock_timestamp()+interval '5 minutes',attempts=1 where id=resend_jid;
 perform public.fl_production('jobs.prepare',null,jsonb_build_object('job_id',resend_jid,'lease_token',lease,'_message_template',jsonb_build_object('version','gift-link-v1')));
 perform public.fl_production('jobs.dispatch',null,jsonb_build_object('job_id',resend_jid,'lease_token',lease));
 perform public.fl_production('jobs.finish',null,jsonb_build_object('job_id',resend_jid,'lease_token',lease,'success',true,'provider_reference','synthetic-corrected-accepted','accepted_at',clock_timestamp()));
 -- The correction above counts as a resend. Simulate the end of its cooldown.
 update foreverlink_private.delivery_requests set created_at=now()-interval '11 minutes' where order_id=oid and request_key='explicit-contact-correction';
 r:=public.fl_production('delivery.resend',buyer,jsonb_build_object('order_id',oid,'channel','email','request_key','explicit-safe-resend'));
 perform pg_temp.assert_ok((r->>'queued')::boolean,'owner can explicitly resend accepted channel');
 perform public.fl_production('delivery.resend',buyer,jsonb_build_object('order_id',oid,'channel','email','request_key','explicit-safe-resend'));
 perform pg_temp.assert_ok((select count(*)=1 from foreverlink_private.jobs where dedupe_key='gift-resend:'||oid||':explicit-safe-resend'),'resend replay creates exactly one logical send');
 select id into resend_jid from foreverlink_private.jobs where dedupe_key='gift-resend:'||oid||':explicit-safe-resend';
 update foreverlink_private.jobs set status='running',lease_token=lease,lease_until=clock_timestamp()+interval '5 minutes',attempts=1 where id=resend_jid;
 r:=public.fl_production('jobs.prepare',null,jsonb_build_object('job_id',resend_jid,'lease_token',lease,'_message_template',jsonb_build_object('version','gift-link-v1')));
 perform pg_temp.assert_ok(r->'delivery'->>'gift_url'=link,'explicit resend preserves the released gift link');
 perform public.fl_production('jobs.dispatch',null,jsonb_build_object('job_id',resend_jid,'lease_token',lease));
 perform public.fl_production('jobs.finish',null,jsonb_build_object('job_id',resend_jid,'lease_token',lease,'success',false,'_uncertain',true,'error','Synthetic ambiguity'));
 perform public.fl_production('admin.delivery.reconcile',admin_id,jsonb_build_object('job_id',resend_jid,'outcome','not_sent','evidence','Verified provider logs prove the request was not sent.'));
 perform pg_temp.assert_ok((select status='failed' and failed_at is not null and provider_reference is null from foreverlink_private.delivery_attempts where job_id=resend_jid),'not-sent reconciliation records definitive failure');
 perform public.fl_production('admin.jobs.retry',admin_id,jsonb_build_object('job_id',resend_jid));
 perform pg_temp.assert_ok((select status='pending' from foreverlink_private.jobs where id=resend_jid),'definitively unsent attempt can safely retry the original logical job');
 -- Payment messages target the purchaser account even when a gift recipient was chosen.
 insert into foreverlink_private.payments(order_id,payer_id,purpose,amount_minor,currency,status,provider_payment_id) values(oid,buyer,'purchase',1,'INR','captured','synthetic-financial-notice');
 update foreverlink_private.orders set paid_at=clock_timestamp() where id=oid;
 insert into foreverlink_private.jobs(kind,order_id,dedupe_key,payload,status,lease_token,lease_until,attempts) values('notification.payment_confirmed',oid,'synthetic-financial:'||oid,'{"channel":"email"}','running',lease,clock_timestamp()+interval '5 minutes',1) returning id into payment_jid;
 r:=public.fl_production('jobs.prepare',null,jsonb_build_object('job_id',payment_jid,'lease_token',lease));
 perform pg_temp.assert_ok(r->'delivery'->>'destination'='delivery-buyer@example.invalid' and not (r->'delivery'?'gift_url'),'financial notice targets purchaser, omits gift capability');
 perform pg_temp.expect_domain(format('select public.fl_operations(''admin.operations'',%L,''{}'')',buyer),'buyer cannot read admin delivery attempts');
 r:=public.fl_operations('admin.operations',admin_id,'{}');
 perform pg_temp.assert_ok(exists(select 1 from jsonb_array_elements(r->'delivery_attempts') x where x->>'job_id'=jid::text and x->>'destination'='recipient@example.invalid'),'admin attempt keeps original destination after correction');
 perform pg_temp.assert_ok(exists(select 1 from jsonb_array_elements(r->'jobs') x where x->>'id'=jid::text and x->>'channel'='email' and x->>'destination_masked'='r***@example.invalid') and exists(select 1 from jsonb_array_elements(r->'delivery_attempts') x where x->>'job_id'=jid::text),'admin operational projection includes masked send context');
 insert into foreverlink_private.orders(product_id,product_title,template_key,template_version,kind,purchaser_id,current_owner_id,request_subject,request_key,amount_minor,currency,status,hosting_months,payment_mode,fulfilment_status)
 values('xxx3','Test isolated gift','hold-me-close',2,'paid',buyer,buyer,'delivery-test-only','delivery-test-only',19900,'INR','PAYMENT_PENDING',6,'test','submitted') returning id into test_oid;
 insert into foreverlink_private.jobs(kind,order_id,dedupe_key,payload,status,lease_token,lease_until,attempts) values('notification.gift_ready',test_oid,'test-isolated-delivery:'||test_oid,'{"channel":"email"}','running',lease,clock_timestamp()+interval '5 minutes',1) returning id into payment_jid;
 perform pg_temp.expect_domain(format('select public.fl_production(''jobs.prepare'',null,%L::jsonb)',jsonb_build_object('job_id',payment_jid,'lease_token',lease,'_message_template',jsonb_build_object('version','gift-link-v1'))::text),'Test Mode never sends production gifts');
 perform pg_temp.expect_domain(format('select public.fl_production(''delivery.resend'',%L,%L::jsonb)',buyer,jsonb_build_object('order_id',test_oid,'channel','email','request_key','test-mode-no-resend')::text),'test gift cannot be resent');
 insert into foreverlink_private.orders(product_id,product_title,template_key,template_version,kind,purchaser_id,current_owner_id,request_subject,request_key,amount_minor,currency,status,hosting_hours,fulfilment_status,ready_at,released_at,expires_at,retention_until,operational_delivery)
 values('xxx3','Expired isolated gift','hold-me-close',2,'free',buyer,buyer,'delivery-expired-only','delivery-expired-only',0,'INR','READY',24,'released',now()-interval '2 days',now()-interval '2 days',now()-interval '1 day',now()-interval '1 day','{"email":"expired@example.invalid"}') returning id into expired_oid;
 insert into foreverlink_private.jobs(kind,order_id,dedupe_key,payload,status,lease_token,lease_until,attempts) values('notification.gift_ready',expired_oid,'expired-delivery:'||expired_oid,'{"channel":"email"}','running',lease,clock_timestamp()+interval '5 minutes',1) returning id into payment_jid;
 perform pg_temp.expect_domain(format('select public.fl_production(''jobs.prepare'',null,%L::jsonb)',jsonb_build_object('job_id',payment_jid,'lease_token',lease,'_message_template',jsonb_build_object('version','gift-link-v1'))::text),'expired gift cannot prepare a delivery');
 update foreverlink_private.orders set status='CANCELLED' where id=oid;
 perform pg_temp.expect_domain(format('select public.fl_production(''delivery.resend'',%L,%L::jsonb)',buyer,jsonb_build_object('order_id',oid,'channel','email','request_key','revoked-resend-test')::text),'revoked gift cannot be resent');
 perform pg_temp.assert_ok(not (select foreverlink_private.gift_viewable(o) from foreverlink_private.orders o where id=oid),'revoked gift remains unavailable');
 update foreverlink_private.orders set content_cleanup_started_at=clock_timestamp() where id=oid;
 perform pg_temp.assert_ok(not exists(select 1 from foreverlink_private.delivery_revisions where order_id=oid and contacts<>'{}'::jsonb)
  and not exists(select 1 from foreverlink_private.delivery_requests where order_id=oid and facts?'delivery')
  and not exists(select 1 from foreverlink_private.delivery_consents where order_id=oid)
  and not exists(select 1 from foreverlink_private.jobs where order_id=oid and delivery_binding?'destination')
  and not exists(select 1 from foreverlink_private.delivery_attempts where order_id=oid and destination_snapshot is not null)
  and not exists(select 1 from foreverlink_private.delivery_reconciliations x join foreverlink_private.jobs y on y.id=x.job_id where y.order_id=oid and x.evidence<>'Removed after gift content cleanup.'),'irreversible cleanup removes contact and consent evidence PII from new history');
 perform pg_temp.assert_ok((select provider_reference='synthetic-delivery-accepted' from foreverlink_private.delivery_attempts where job_id=jid and accepted_at is not null),'cleanup retains non-contact provider acceptance audit');
 r:=public.fl_operations('admin.operations',admin_id,'{}');
 perform pg_temp.assert_ok(not exists(select 1 from jsonb_array_elements(r->'delivery_attempts') x where x->>'order_id'=oid::text and x->>'destination' is not null),'cleanup removes admin attempt contacts');
end $$;
select 'gift link delivery rollback checks passed' as result;
rollback;
