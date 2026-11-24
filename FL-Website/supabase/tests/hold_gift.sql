-- Synthetic owner-run contract checks. Run on the old schema first (must fail),
-- then with the migration in the same rollback transaction. Never send messages.
begin;
create or replace function pg_temp.assert_ok(value boolean,label text) returns void language plpgsql as $$ begin if value is distinct from true then raise exception 'ASSERTION FAILED: %',label; end if; end $$;
create or replace function pg_temp.expect_domain(command text,label text) returns void language plpgsql as $$ begin execute command; raise exception 'ASSERTION FAILED: expected rejection: %',label; exception when sqlstate 'P0001' then if sqlerrm like 'ASSERTION FAILED:%' then raise; end if; end $$;
select pg_temp.assert_ok(to_regprocedure('public.fl_gift(text,uuid,jsonb)') is not null,'gift boundary exists');
select pg_temp.assert_ok(not has_function_privilege('anon','public.fl_gift(text,uuid,jsonb)','EXECUTE') and not has_function_privilege('authenticated','public.fl_gift(text,uuid,jsonb)','EXECUTE'),'gift boundary service only');
select pg_temp.assert_ok(not has_table_privilege('service_role','foreverlink_private.gift_sessions','SELECT'),'sessions private even from direct service access');
insert into auth.users(id,instance_id,aud,role,email,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,is_anonymous,created_at,updated_at) values
 ('f4910000-0000-4000-8000-000000000001','00000000-0000-0000-0000-000000000000','authenticated','authenticated','gift-owner@example.invalid',now(),'{"provider":"email"}','{}',false,now(),now()),
 ('f4910000-0000-4000-8000-000000000002','00000000-0000-0000-0000-000000000000','authenticated','authenticated','gift-other@example.invalid',now(),'{"provider":"email"}','{}',false,now(),now());
-- Exercise disabled -> released transitions without assuming the deployed registry is disabled.
update foreverlink_private.settings set registered_free_enabled=true where singleton;
update foreverlink_private.template_releases set enabled=false where template_key='hold-me-close' and template_version=2;
do $$
declare owner_id uuid:='f4910000-0000-4000-8000-000000000001'; other_id uuid:='f4910000-0000-4000-8000-000000000002';
 oid uuid; paid_oid uuid; legacy_oid uuid; expired_oid uuid; expired_artifact uuid; job_id uuid; worker_lease uuid; ids uuid[]; borrowed uuid; token_hash text; secret_id uuid; epoch bigint; saved_payload jsonb; saved_manifest jsonb; saved_release timestamptz; expiry timestamptz;
 r jsonb; d jsonb; seen jsonb; opened jsonb; link text; session_hash text:=repeat('a',64); preview_hash text:=repeat('b',64); client_hash text:=repeat('c',64); pin_hash text:='pbkdf2-sha256$600000$'||repeat('d',32)||'$'||repeat('e',64); i int;
begin
 perform pg_temp.assert_ok((select template_version=2 from foreverlink_private.products where id='xxx3'),'new Hold product version is two');
 perform pg_temp.assert_ok((select demo_url='https://hold-me-close.foreverlink.online/v2/' from foreverlink_private.products where id='xxx3'),'Hold catalog uses the fragmentless demo link');
 perform pg_temp.assert_ok((select not enabled from foreverlink_private.template_releases where template_key='hold-me-close' and template_version=2),'deployment starts disabled');
 r:=public.fl_production('orders.draft',owner_id,'{"product_id":"xxx3","request_key":"hold-v2-draft-test","delivery":{"email":"gift-owner@example.invalid"}}');
 oid:=(r->'order'->>'id')::uuid;
 perform pg_temp.assert_ok((r->'personalization'->>'schema_version')::int=2,'draft schema matches snapshot');
 perform pg_temp.assert_ok(r->'order'->>'template_key'='hold-me-close','order projection contains template key');
 r:=public.fl_production('personalizations.get',owner_id,jsonb_build_object('order_id',oid));
 perform pg_temp.assert_ok(r->>'template_key'='hold-me-close' and (r->>'template_version')::int=2,'owner metadata identifies editor');
 for i in 1..3 loop
   ids:=array_append(ids,gen_random_uuid());
   insert into foreverlink_private.uploads(id,order_id,path,filename,content_type,size_bytes,status,verified_at,upload_expires_at) values(ids[i],oid,'orders/'||oid||'/'||ids[i],'photo-'||i||'.jpg','image/jpeg',32,'ready',now(),now()-interval '1 minute');
 end loop;
 d:=jsonb_build_object('recipient','Synthetic recipient','sender','Synthetic sender','message','A private synthetic letter','final_message','Synthetic final message','photos',to_jsonb(ids),'music',null);
 r:=public.fl_production('personalizations.update',owner_id,jsonb_build_object('order_id',oid,'schema_version',2,'data',d||jsonb_build_object('message',repeat('a',3000))));
 perform pg_temp.assert_ok(char_length(r->'personalization'->'data'->>'message')=3000,'3,000-character letter is accepted');
 perform pg_temp.expect_domain(format('select public.fl_production(''personalizations.update'',%L,%L::jsonb)',owner_id,jsonb_build_object('order_id',oid,'schema_version',2,'data',d||jsonb_build_object('message',repeat('a',3001)))::text),'3,001-character letter is rejected');
 perform public.fl_production('personalizations.update',owner_id,jsonb_build_object('order_id',oid,'schema_version',2,'data',d-'photos'));
 perform pg_temp.expect_domain(format('select public.fl_production(''personalizations.lock'',%L,%L::jsonb)',owner_id,jsonb_build_object('order_id',oid)::text),'exactly three photos required at lock');
 perform pg_temp.expect_domain(format('select public.fl_production(''personalizations.update'',%L,%L::jsonb)',owner_id,jsonb_build_object('order_id',oid,'schema_version',2,'data',d||'{"videos":[]}'::jsonb)::text),'unsupported media rejected');
 perform public.fl_production('personalizations.update',owner_id,jsonb_build_object('order_id',oid,'schema_version',2,'data',d,'_pin_hash',pin_hash));
 perform public.fl_production('personalizations.lock',owner_id,jsonb_build_object('order_id',oid));
 r:=public.fl_gift('gifts.prepare',owner_id,jsonb_build_object('order_id',oid));
 perform pg_temp.assert_ok((r->>'prepared')::boolean and not (r->>'released')::boolean,'preparation can freeze without deployed renderer');
 select share_token_hash,token_secret_id,private_payload,media_manifest into token_hash,secret_id,saved_payload,saved_manifest from foreverlink_private.artifacts where order_id=oid;
 perform pg_temp.assert_ok(token_hash ~ '^[a-f0-9]{64}$' and secret_id is not null and saved_payload->'photos'=jsonb_build_array(jsonb_build_object('id',ids[1]),jsonb_build_object('id',ids[2]),jsonb_build_object('id',ids[3])),'frozen payload preserves exact order');
 perform pg_temp.expect_domain(format('select public.fl_gift(''gifts.link'',%L,%L::jsonb)',owner_id,jsonb_build_object('order_id',oid)::text),'disabled deployment cannot issue a recipient link');
 update foreverlink_private.template_releases set enabled=true,
  release_identity=case when release_identity='pending-publication' then 'synthetic-rollback-only' else release_identity end,
  verified_at=coalesce(verified_at,clock_timestamp()) where template_key='hold-me-close' and template_version=2;
 r:=public.fl_gift('origin.allowed',null,jsonb_build_object('origin',(select origin from foreverlink_private.template_releases where template_key='hold-me-close' and template_version=2)));
 perform pg_temp.assert_ok((r->>'allowed')::boolean,'enabled exact template origin allowed');
 r:=public.fl_gift('origin.allowed',null,'{"origin":"https://fl-hold-me-close.pages.dev.attacker.invalid"}');
 perform pg_temp.assert_ok(not (r->>'allowed')::boolean,'origin lookalike rejected');
 perform pg_temp.expect_domain(format('select public.fl_gift(''gifts.prepare'',%L,%L::jsonb)',other_id,jsonb_build_object('order_id',oid)::text),'nonowner preparation denied');
 r:=public.fl_gift('gifts.prepare',owner_id,jsonb_build_object('order_id',oid));
 select o.released_at,o.expires_at into saved_release,expiry from foreverlink_private.orders o where id=oid;
 perform pg_temp.assert_ok((r->>'released')::boolean and (r->>'viewable')::boolean and expiry=saved_release+interval '24 hours','admitted free release starts hosting and recipient access before dispatch');
 perform public.fl_gift('gifts.prepare',owner_id,jsonb_build_object('order_id',oid));
 perform pg_temp.assert_ok((select a.share_token_hash=token_hash and a.token_secret_id=secret_id and a.private_payload=saved_payload and a.media_manifest=saved_manifest and o.released_at=saved_release and o.expires_at=expiry from foreverlink_private.artifacts a join foreverlink_private.orders o on o.id=a.order_id where o.id=oid),'repeat preparation preserves token snapshot and hosting');
 r:=public.fl_gift('gifts.link',owner_id,jsonb_build_object('order_id',oid));
 perform pg_temp.assert_ok(r->>'url' like '%#gift=%','share link is available before provider acceptance');
 -- A payment notification does not change the already authorized release.
 insert into foreverlink_private.delivery_attempts(order_id,channel,purpose,status,provider_reference,accepted_at) values(oid,'email','notification.payment_confirmed','accepted','synthetic-payment-notification',clock_timestamp());
 r:=public.fl_gift('recipient.inspect',null,jsonb_build_object('_share_hash',token_hash,'_client_hash',client_hash,'_template_key','hold-me-close','_template_version',2));
 perform pg_temp.assert_ok(not coalesce((r->>'denied')::boolean,false),'released gift remains available independently of payment-notification acceptance');
 insert into foreverlink_private.delivery_attempts(order_id,channel,purpose,status,provider_reference,accepted_at) values(oid,'email','notification.gift_ready','accepted','synthetic-gift-notification',clock_timestamp());
 perform pg_temp.assert_ok((select delivered_at is null from foreverlink_private.orders where id=oid),'acceptance never fabricates delivery receipt');
 r:=public.fl_gift('gifts.link',owner_id,jsonb_build_object('order_id',oid)); link:=r->>'url';
 perform pg_temp.assert_ok(link like (select base_url from foreverlink_private.template_releases where template_key='hold-me-close' and template_version=2)||'#gift=%' and split_part(link,'#gift=',2) ~ '^[a-f0-9]{64}$' and link not like '%'||token_hash||'%','owner recovers capability on the registered template path');
 seen:=public.fl_gift('recipient.inspect',null,jsonb_build_object('_share_hash',token_hash,'_client_hash',client_hash,'_template_key','hold-me-close','_template_version',2)); epoch:=(seen->>'epoch')::bigint;
 perform pg_temp.assert_ok(seen->>'pin_hash'=pin_hash,'internal inspect supplies existing salted PIN hash');
 r:=public.fl_gift('recipient.inspect',null,jsonb_build_object('_share_hash',token_hash,'_client_hash',client_hash,'_template_key','hold-me-close','_template_version',1));
 perform pg_temp.assert_ok((r->>'denied')::boolean,'requested template mismatch denied before PIN work');
 perform pg_temp.expect_domain(format('select public.fl_gift(''recipient.open'',null,%L::jsonb)',jsonb_build_object('_share_hash',token_hash,'_epoch',epoch,'_pin_hash',null,'_session_hash',session_hash,'_template_key','hold-me-close','_template_version',2)::text),'missing verified PIN hash cannot open');
 opened:=public.fl_gift('recipient.open',null,jsonb_build_object('_share_hash',token_hash,'_epoch',epoch,'_pin_hash',pin_hash,'_session_hash',session_hash,'_template_key','hold-me-close','_template_version',2));
 perform pg_temp.assert_ok(opened->'payload'=saved_payload and opened->'payload'->>'message'='A private synthetic letter' and (opened->>'expires_at')::timestamptz<=clock_timestamp()+interval '15 minutes','recipient gets allowlisted frozen payload with short deadline');
 perform pg_temp.assert_ok(not (opened::text like '%'||pin_hash||'%') and not (opened::text like '%'||token_hash||'%'),'recipient projection excludes credentials');
 r:=public.fl_gift('recipient.session',null,jsonb_build_object('_session_hash',session_hash));
 perform pg_temp.assert_ok(r->'payload'=opened->'payload','session refresh projects same snapshot');
 r:=public.fl_gift('recipient.media',null,jsonb_build_object('_session_hash',session_hash,'upload_id',ids[2]));
 perform pg_temp.assert_ok(r->'upload'->>'path'='orders/'||oid||'/'||ids[2],'manifest media streams private path');
 -- Simulate an unexpired link issued before preview retirement for this same accessible gift.
 insert into foreverlink_private.gift_sessions(session_hash,artifact_id,access_epoch,preview,preview_owner_id,expires_at)
 select preview_hash,a.id,a.access_epoch,true,owner_id,clock_timestamp()+interval '10 minutes'
 from foreverlink_private.artifacts a where a.order_id=oid;
 perform pg_temp.expect_domain(format('select public.fl_gift(''recipient.session'',null,%L::jsonb)',jsonb_build_object('_session_hash',preview_hash)::text),'legacy preview cannot read text after retirement');
 perform pg_temp.expect_domain(format('select public.fl_gift(''recipient.media'',null,%L::jsonb)',jsonb_build_object('_session_hash',preview_hash,'upload_id',ids[2])::text),'legacy preview cannot read media after retirement');
 update foreverlink_private.template_releases set enabled=false where template_key='hold-me-close' and template_version=2;
 perform pg_temp.expect_domain(format('select public.fl_gift(''recipient.session'',null,%L::jsonb)',jsonb_build_object('_session_hash',session_hash)::text),'disabled template revokes recipient session reads');
 r:=public.fl_production('orders.get',owner_id,jsonb_build_object('order_id',oid));
 perform pg_temp.assert_ok(not coalesce((r->'order'->>'artifact_available')::boolean,false),'disabled template also hides dashboard availability');
 update foreverlink_private.template_releases set enabled=true where template_key='hold-me-close' and template_version=2;
 -- The existing worker RPC uses the same evidence and lease boundary.
 select id into job_id from foreverlink_private.jobs where dedupe_key='fulfilment:'||oid;
 worker_lease:=gen_random_uuid();
 update foreverlink_private.jobs set status='running',lease_until=clock_timestamp()+interval '2 minutes',lease_token=worker_lease,attempts=1 where id=job_id;
 r:=public.fl_production('jobs.prepare',null,jsonb_build_object('job_id',job_id,'lease_token',worker_lease));
 perform pg_temp.assert_ok(r->>'order_id'=oid::text and r->>'template_key'='hold-me-close','worker preparation identifies the exact supported order');
 perform public.fl_gift('gifts.prepare_internal',null,jsonb_build_object('order_id',oid));
 perform public.fl_production('jobs.finish',null,jsonb_build_object('job_id',job_id,'lease_token',worker_lease,'success',true));
 perform pg_temp.assert_ok((select status='succeeded' from foreverlink_private.jobs where id=job_id),'worker completion records actual released evidence');
 -- A locked unpaid gift can be prepared, while access requires release.
 insert into foreverlink_private.orders(product_id,product_title,template_key,template_version,kind,purchaser_id,current_owner_id,request_subject,request_key,amount_minor,currency,status,hosting_months,fulfilment_status) values('xxx3','Synthetic paid Hold','hold-me-close',2,'paid',owner_id,owner_id,'hold-test','hold-unpaid-test',19900,'INR','PAYMENT_PENDING',6,'submitted') returning id into paid_oid;
 ids:=array[]::uuid[];
 for i in 1..3 loop
   ids:=array_append(ids,gen_random_uuid());
   insert into foreverlink_private.uploads(id,order_id,path,filename,content_type,size_bytes,status,verified_at) values(ids[i],paid_oid,'orders/'||paid_oid||'/'||ids[i],'private.jpg','image/jpeg',32,'ready',now());
 end loop;
 borrowed:=ids[1];
 insert into foreverlink_private.personalizations(order_id,schema_version,data,locked_at,submitted_at) values(paid_oid,2,d||jsonb_build_object('photos',to_jsonb(ids)),now(),now());
 perform public.fl_gift('gifts.prepare',owner_id,jsonb_build_object('order_id',paid_oid));
 perform pg_temp.assert_ok((select released_at is null and expires_at is null from foreverlink_private.orders where id=paid_oid),'unpaid preparation never starts hosting');
 perform pg_temp.expect_domain(format('select foreverlink_private.release_order(%L,null,''hold-me-close/2'')',paid_oid),'direct trusted release still enforces payment');
 perform pg_temp.expect_domain(format('select public.fl_gift(''gifts.preview'',%L,%L::jsonb)',owner_id,jsonb_build_object('order_id',paid_oid,'_session_hash',repeat('3',64))::text),'an owner cannot issue a retired preview link');
 perform pg_temp.expect_domain(format('select public.fl_gift(''gifts.link'',%L,%L::jsonb)',owner_id,jsonb_build_object('order_id',paid_oid)::text),'unpaid preparation cannot issue recipient access');
 perform pg_temp.expect_domain(format('select public.fl_gift(''recipient.media'',null,%L::jsonb)',jsonb_build_object('_session_hash',session_hash,'upload_id',borrowed)::text),'cross-gift media denied even to same purchaser');
 perform public.fl_production('orders.pin.update',owner_id,jsonb_build_object('order_id',oid,'_pin_hash',null));
 perform pg_temp.expect_domain(format('select public.fl_gift(''recipient.session'',null,%L::jsonb)',jsonb_build_object('_session_hash',session_hash)::text),'PIN epoch change invalidates old session');
 perform pg_temp.expect_domain(format('select public.fl_gift(''recipient.open'',null,%L::jsonb)',jsonb_build_object('_share_hash',token_hash,'_epoch',epoch,'_pin_hash',pin_hash,'_session_hash',repeat('f',64),'_template_key','hold-me-close','_template_version',2)::text),'inspect/open epoch race denied');
 r:=public.fl_gift('gifts.link',owner_id,jsonb_build_object('order_id',oid)); perform pg_temp.assert_ok(r->>'url'=link,'PIN changes preserve share URL');
 for i in 1..15 loop r:=public.fl_gift('recipient.inspect',null,jsonb_build_object('_share_hash',token_hash,'_client_hash',client_hash,'_template_key','hold-me-close','_template_version',2)); end loop;
 perform pg_temp.assert_ok(r->>'reason'='rate_limited' and exists(select 1 from foreverlink_private.gift_attempts where attempts>12),'denied attempts remain durable');
 -- Real lifecycle entry points with synthetic verified-payment evidence only.
 insert into foreverlink_private.payments(order_id,payer_id,purpose,amount_minor,currency,status,provider_payment_id) values(paid_oid,owner_id,'purchase',19900,'INR','captured','synthetic-hold-paid-rollback');
 update foreverlink_private.orders set paid_at=clock_timestamp()-interval '6 minutes' where id=paid_oid;
 perform public.fl_gift('gifts.prepare',owner_id,jsonb_build_object('order_id',paid_oid));
 insert into foreverlink_private.delivery_attempts(order_id,channel,purpose,status,provider_reference,accepted_at) values(paid_oid,'email','notification.gift_ready','accepted','synthetic-paid-gift-notification',clock_timestamp());
 r:=public.fl_gift('gifts.link',owner_id,jsonb_build_object('order_id',paid_oid)); link:=r->>'url';
 select a.share_token_hash,a.access_epoch into token_hash,epoch from foreverlink_private.artifacts a where a.order_id=paid_oid;
 perform public.fl_gift('recipient.open',null,jsonb_build_object('_share_hash',token_hash,'_epoch',epoch,'_pin_hash',null,'_session_hash',repeat('1',64),'_template_key','hold-me-close','_template_version',2));
 perform public.fl_production('transfers.create',owner_id,jsonb_build_object('order_id',paid_oid,'_code_hash',repeat('7',64)));
 perform public.fl_production('transfers.redeem',other_id,jsonb_build_object('_code_hash',repeat('7',64)));
 perform pg_temp.expect_domain(format('select public.fl_gift(''recipient.session'',null,%L::jsonb)',jsonb_build_object('_session_hash',repeat('1',64))::text),'transfer invalidates the pretransfer recipient session');
 perform pg_temp.expect_domain(format('select public.fl_gift(''gifts.link'',%L,%L::jsonb)',owner_id,jsonb_build_object('order_id',paid_oid)::text),'old owner cannot recover share URL');
 r:=public.fl_gift('gifts.link',other_id,jsonb_build_object('order_id',paid_oid));
 perform pg_temp.assert_ok(r->>'url'=link,'transfer preserves raw share URL');
 select a.access_epoch,a.token_secret_id into epoch,secret_id from foreverlink_private.artifacts a where a.order_id=paid_oid;
 perform public.fl_gift('recipient.open',null,jsonb_build_object('_share_hash',token_hash,'_epoch',epoch,'_pin_hash',null,'_session_hash',repeat('2',64),'_template_key','hold-me-close','_template_version',2));
 update foreverlink_private.orders set content_cleanup_started_at=clock_timestamp() where id=paid_oid;
 perform pg_temp.assert_ok(not exists(select 1 from foreverlink_private.gift_sessions s join foreverlink_private.artifacts a on a.id=s.artifact_id where a.order_id=paid_oid) and not exists(select 1 from vault.secrets where id=secret_id),'cleanup fence revokes sessions and encrypted token');
 perform pg_temp.expect_domain(format('select public.fl_gift(''recipient.media'',null,%L::jsonb)',jsonb_build_object('_session_hash',repeat('2',64),'upload_id',borrowed)::text),'cleanup fence denies media');
 -- A recipient session never extends the released hosting deadline.
 insert into foreverlink_private.orders(product_id,product_title,template_key,template_version,kind,purchaser_id,current_owner_id,request_subject,request_key,amount_minor,currency,status,hosting_hours,fulfilment_status,ready_at,released_at,expires_at,retention_until)
 values('xxx3','Expired synthetic Hold','hold-me-close',2,'free',owner_id,owner_id,'hold-test','hold-expired-test',0,'INR','READY',24,'released',clock_timestamp()-interval '2 days',clock_timestamp()-interval '2 days',clock_timestamp()-interval '1 day',clock_timestamp()-interval '1 day') returning id into expired_oid;
 insert into foreverlink_private.artifacts(order_id,template_key,template_version,delivery_mode,template_release_identity,generated_at,released_at,private_payload,media_manifest)
 values(expired_oid,'hold-me-close',2,'dynamic_template',(select release_identity from foreverlink_private.template_releases where template_key='hold-me-close' and template_version=2),clock_timestamp()-interval '2 days',clock_timestamp()-interval '2 days',saved_payload,saved_manifest) returning id into expired_artifact;
 insert into foreverlink_private.delivery_attempts(order_id,channel,purpose,status,provider_reference,accepted_at) values(expired_oid,'email','notification.gift_ready','accepted','synthetic-expired-notification',clock_timestamp()-interval '47 hours');
 insert into foreverlink_private.gift_sessions(session_hash,artifact_id,access_epoch,created_at,expires_at) values(repeat('9',64),expired_artifact,1,clock_timestamp(),clock_timestamp()+interval '14 minutes');
 perform pg_temp.expect_domain(format('select public.fl_gift(''recipient.session'',null,%L::jsonb)',jsonb_build_object('_session_hash',repeat('9',64))::text),'hosting expiry overrides an otherwise live recipient session');
 -- Existing version-one records retain their contract, never auto-converted.
 insert into foreverlink_private.orders(product_id,product_title,template_key,template_version,kind,purchaser_id,current_owner_id,request_subject,request_key,amount_minor,currency,status,hosting_hours) values('xxx3','Legacy Hold','hold-me-close',1,'free',owner_id,owner_id,'hold-test','hold-legacy-test',0,'INR','ACCEPTED',24) returning id into legacy_oid;
 insert into foreverlink_private.personalizations(order_id,schema_version,data) values(legacy_oid,1,'{}');
 perform public.fl_production('personalizations.update',owner_id,jsonb_build_object('order_id',legacy_oid,'schema_version',1,'data','{"recipient":"Legacy","sender":"Legacy","message":"Legacy"}'::jsonb));
 perform pg_temp.expect_domain(format('select public.fl_gift(''gifts.prepare'',%L,%L::jsonb)',owner_id,jsonb_build_object('order_id',legacy_oid)::text),'legacy contract never silently converted to Hold two');
 perform pg_temp.assert_ok((select schema_version=1 from foreverlink_private.personalizations where order_id=legacy_oid),'legacy schema remains one');
end $$;
select 'hold gift behavioral checks passed (all fixtures rolled back)' as result;
rollback;
