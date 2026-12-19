-- Isolated rollback-only delivery contract. No provider calls or send fences.
begin;

create function pg_temp.assert_qr(ok boolean, label text) returns void language plpgsql as $$
begin
 if ok is distinct from true then raise exception 'Assertion failed: %', label; end if;
end $$;

create function pg_temp.reject_qr_preparation(payload jsonb, label text, actor uuid default null)
returns void language plpgsql as $$
begin
 begin
  perform public.fl_production('jobs.prepare', actor, payload);
 exception when sqlstate 'P0001' then return;
 end;
 raise exception 'Expected delivery preparation rejection: %', label;
end $$;

create function pg_temp.reject_qr_action(action text, actor uuid, payload jsonb, label text)
returns void language plpgsql as $$
begin
 begin
  perform public.fl_production(action,actor,payload);
 exception when sqlstate 'P0001' then return;
 end;
 raise exception 'Expected task rejection: %',label;
end $$;

insert into auth.users(id,instance_id,aud,role,email,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,is_anonymous,created_at,updated_at)
values
 ('f4970000-0000-4000-8000-000000000001','00000000-0000-0000-0000-000000000000',
  'authenticated','authenticated','qr-buyer@example.invalid',now(),'{}','{}',false,now(),now()),
 ('f4970000-0000-4000-8000-000000000002','00000000-0000-0000-0000-000000000000',
  'authenticated','authenticated','qr-admin@example.invalid',now(),'{}','{}',false,now(),now());
insert into foreverlink_private.admin_users(user_id,enabled) values('f4970000-0000-4000-8000-000000000002',true);
update public.profiles set display_name='José Martínez' where id='f4970000-0000-4000-8000-000000000001';

-- The Constellation product and its publication are managed outside migrations.
insert into foreverlink_private.products(id,slug,title,template_key,template_version,kind,price_minor,currency,hosting_months,published)
values
 ('gift_constellation_love','constellation-love','Constellation Love','night-sky-love',2,'paid',12900,'INR',6,false),
 ('qr-other-evening','another-evening','Our evening','our-evening',2,'paid',6900,'INR',6,false),
 ('qr-fixture-unrelated','qr-fixture-unrelated','Unrelated gift','melody-secret',2,'paid',4200,'INR',6,false)
on conflict (id) do nothing;

insert into foreverlink_private.products(id,slug,title,template_key,template_version,kind,price_minor,currency,hosting_months,published)
values ('qr-canonical-evening','our-evening','Our evening','our-evening',2,'paid',6900,'INR',6,false)
on conflict (slug) do nothing;

update foreverlink_private.template_releases
set enabled=true, verified_at=now(),
 release_identity=case when release_identity='pending-publication' then 'qr-contract-local-fixture' else release_identity end
where template_key in ('night-sky-love','melody-secret','valentine-edition','our-evening') and template_version=2 and not enabled;
update foreverlink_private.settings set short_gift_tokens_enabled=true where singleton;

do $$
declare
 evening_id text := (select id from foreverlink_private.products where slug='our-evening');
 buyer constant uuid:='f4970000-0000-4000-8000-000000000001';
 operator constant uuid:='f4970000-0000-4000-8000-000000000002';
 target record;
 release foreverlink_private.template_releases%rowtype;
 oid uuid;
 jid uuid;
 lease uuid;
 token text;
 link text;
 payload jsonb;
 prepared jsonb;
 retried jsonb;
 message_version text;
 task jsonb;
 details jsonb;
 payment_time timestamptz:=now()-interval '10 minutes';
 release_time timestamptz:=now()-interval '6 minutes';
 contacts constant jsonb:='{"email":"qr-recipient@example.invalid","whatsapp":"+919876543210"}';
begin
 perform pg_temp.assert_qr(not has_function_privilege('authenticated','public.fl_production(text,uuid,jsonb)','EXECUTE'),
  'buyer cannot call the internal preparation RPC');

 for target in select * from (values
  ('evening_email',evening_id,'our-evening','paid','captured','email',true,'evening'),
  ('evening_manual',evening_id,'our-evening','paid','captured','whatsapp',true,'evening'),
  ('evening_other','qr-other-evening','our-evening','paid','captured','email',true,null),
  ('evening_legacy',evening_id,'our-evening','paid','captured','email',false,null),
  ('cosmic','gift_constellation_love','night-sky-love','paid','captured','whatsapp',true,'cosmic'),
  ('vinyl','xxx2','melody-secret','paid','captured','email',true,'vinyl'),
  ('valentine','xxx1','valentine-edition','paid','captured','email',true,'valentine'),
  ('free_exact_product','xxx2','melody-secret','free',null,'email',true,null),
  ('free_manual','xxx1','valentine-edition','free',null,'whatsapp',true,null),
  ('unrelated_same_template','qr-fixture-unrelated','melody-secret','paid','captured','email',true,null),
  ('legacy_binding','xxx2','melody-secret','paid','captured','email',false,null),
  ('uncaptured','xxx2','melody-secret','paid','authorized','email',true,null)
 ) cases(label, product_id, template_key, order_kind, payment_status, channel, aware_worker, expected_card) loop
  select * into strict release from foreverlink_private.template_releases r
   where r.template_key=target.template_key and r.template_version=2 and r.enabled;

  -- Start from a released snapshot to isolate the delivery contract. The order
  -- label is deliberately unrelated to its catalog identity and template key.
  insert into foreverlink_private.orders(product_id,product_title,template_key,template_version,kind,
   purchaser_id,current_owner_id,request_subject,request_key,amount_minor,currency,status,hosting_hours,hosting_months,
   fulfilment_status,paid_at,ready_at,released_at,expires_at,retention_until,original_delivery,operational_delivery)
  values(target.product_id,'Synthetic renamed gift',target.template_key,2,target.order_kind,
   buyer,buyer,'qr-delivery-contract','qr-contract-'||target.label,case when target.order_kind='paid' then 4200 else 0 end,
   'INR','READY',case when target.order_kind='free' then 24 end,case when target.order_kind='paid' then 6 end,
   'released',case when target.order_kind='paid' then payment_time end,release_time,release_time,
   release_time+case when target.order_kind='free' then interval '24 hours' else interval '6 months' end,
   release_time+case when target.order_kind='free' then interval '24 hours' else interval '6 months 7 days' end,contacts,contacts)
  returning id into oid;

  if target.order_kind='paid' then
   insert into foreverlink_private.payments(order_id,payer_id,purpose,amount_minor,currency,status,provider_mode,provider_payment_id,paid_at)
   values(oid,buyer,'purchase',4200,'INR',target.payment_status,'live','qr-contract-payment-'||oid,
    case when target.payment_status='captured' then payment_time end);
  else
   insert into foreverlink_private.free_reservations(subject_id,request_date,order_id,admitted_limit)
   values(buyer,current_date,oid,3);
  end if;

  token:=case when target.label in ('cosmic','vinyl','evening_email') then foreverlink_private.issue_gift_share_token()
    else encode(extensions.gen_random_bytes(32),'hex') end;
  link:=release.base_url||'#gift='||token;
  insert into foreverlink_private.artifacts(order_id,template_key,template_version,delivery_mode,template_release_identity,
   generated_at,released_at,share_token_hash,token_secret_id,private_payload,media_manifest)
  values(oid,target.template_key,2,'dynamic_template',release.release_identity,
   release_time,release_time,foreverlink_private.gift_share_hash(token),
   vault.create_secret(token,'qr_contract_'||oid),'{"recipient":"QR Fixture"}','[]');

  lease:=gen_random_uuid();
  insert into foreverlink_private.jobs(kind,order_id,dedupe_key,payload,status,attempts,lease_token,lease_until)
  values('notification.gift_ready',oid,'qr-delivery-contract:'||oid,jsonb_build_object('channel',target.channel),
   'running',1,lease,clock_timestamp()+interval '5 minutes') returning id into jid;
  message_version:=case when target.label in ('cosmic','evening_manual') then 'manual-whatsapp-v3' when target.label='free_manual' then 'manual-whatsapp-v2'
   when target.channel='whatsapp' then 'manual-whatsapp-v1' else 'gift-link-v1' end;
  payload:=jsonb_build_object('job_id',jid,'lease_token',lease,'_message_template',jsonb_build_object('version',message_version));
  if target.aware_worker then payload:=payload||'{"_gift_qr_v1":true}'; end if;

  if target.label='uncaptured' then
   perform pg_temp.reject_qr_preparation(payload,'paid order with only an authorized payment cannot prepare');
   continue;
  end if;
  if target.label='vinyl' then
   perform pg_temp.reject_qr_preparation(jsonb_set(payload,'{_message_template,qr_template}','"cosmic"'),
    'a buyer cannot prepare a gift with a chosen card',buyer);
  end if;

  prepared:=public.fl_production('jobs.prepare',null,payload);
  if message_version='manual-whatsapp-v3' then
   perform pg_temp.assert_qr(not ((prepared->'delivery') ?| array['gift_url','whatsapp_destination','recipient_name','sender_name'])
    and prepared#>'{delivery,message_template}'='{"version":"manual-whatsapp-v3"}'::jsonb
    and prepared#>>'{delivery,destination}'='mail-admin@foreverlink.online'
    and prepared#>>'{delivery,job_id}'=jid::text and (prepared#>>'{delivery,day_number}')::integer>0
    and prepared#>>'{delivery,order_day}'=(payment_time at time zone 'Asia/Kolkata')::date::text,
    'notification carries only an Admin task and daily number');
   perform pg_temp.assert_qr((select j.delivery_binding#>>'{message_template,qr_template}'=target.expected_card
     and position(token in j.payload::text||j.delivery_binding::text)=0 from foreverlink_private.jobs j where j.id=jid),
     'card bound without storing a private link');
   perform pg_temp.reject_qr_action('admin.delivery.whatsapp_queue',buyer,'{}','buyer cannot list tasks');
   details:=public.fl_production('admin.delivery.whatsapp_queue',operator,'{}');
   perform pg_temp.assert_qr((details->'pending') @> jsonb_build_array(jsonb_build_object('id',jid))
     and position(token in details::text)=0,'task already waiting before dispatch');
  else
  perform pg_temp.assert_qr(prepared#>>'{delivery,gift_url}'=link,target.label||' uses the exact release URL with its Vault capability');
  perform pg_temp.assert_qr(prepared#>>'{delivery,message_template,qr_template}' is not distinct from target.expected_card,
   target.label||' attaches only the card authorized by the order');
  perform pg_temp.assert_qr(prepared#>>'{delivery,channel}'='email' and prepared#>>'{delivery,message_template,version}'=message_version,
   target.label||' preserves the email transport and prepared message version');
  if target.channel='whatsapp' then
   perform pg_temp.assert_qr(prepared#>>'{delivery,whatsapp_destination}'=contacts->>'whatsapp' and
    prepared#>>'{delivery,destination}'=(select delivery_binding->>'operator_email' from foreverlink_private.jobs where id=jid),
    target.label||' still prepares an operator request for the bound WhatsApp number');
  else
   perform pg_temp.assert_qr(prepared#>>'{delivery,destination}'=contacts->>'email',target.label||' still targets the recipient email');
  end if;
  perform pg_temp.assert_qr((select j.delivery_binding->'message_template'=prepared#>'{delivery,message_template}'
   and position(token in j.payload::text||j.delivery_binding::text)=0 from foreverlink_private.jobs j where j.id=jid),
   target.label||' persists the template choice without storing the private URL in the queue');

  end if;
  if target.label='cosmic' then
   perform pg_temp.assert_qr((select delivery_binding#>>'{message_template,purchaser_first_name}' from foreverlink_private.jobs where id=jid)='José'
    and prepared#>>'{delivery,job_id}'=jid::text,'preparation binds the purchaser greeting to the job');
   update public.profiles set display_name='Changed Name' where id=buyer;
  end if;

  if target.label in ('cosmic','vinyl','legacy_binding','evening_email','evening_manual','evening_legacy') then
   perform public.fl_production('jobs.finish',null,payload||'{"success":false,"error":"Synthetic failure before dispatch"}');
   if message_version='manual-whatsapp-v3' then
    task:=jsonb_build_object('job_id',jid,'intent','review');
    details:=public.fl_production('admin.delivery.whatsapp_task',operator,task);
    perform pg_temp.assert_qr(details->>'status'='ready','failed operator mail never blocks a ready gift');
    perform pg_temp.reject_qr_action('delivery.resend',buyer,jsonb_build_object('order_id',oid,'channel','whatsapp','request_key','duplicate-test'),'pending manual send blocks resend');
    perform pg_temp.reject_qr_action('delivery.update',buyer,jsonb_build_object('order_id',oid,'delivery',contacts,'request_key','duplicate-test-2'),'same-contact update blocked while pending');
    begin
     perform public.fl_production('admin.delivery.mark_sent',operator,task-'intent');
     details:=public.fl_production('admin.delivery.whatsapp_queue',operator,'{}');
     perform pg_temp.assert_qr((details->'sent') @> jsonb_build_array(jsonb_build_object('id',jid))
       and not (details->'pending') @> jsonb_build_array(jsonb_build_object('id',jid)),'manual send works after mail failure');
     perform pg_temp.reject_qr_action('admin.delivery.whatsapp_task',operator,jsonb_set(task,'{intent}','"open"'),'completed task cannot reopen');
     raise sqlstate 'ZX002';
    exception when sqlstate 'ZX002' then null;
    end;
   end if;
   lease:=gen_random_uuid();
   update foreverlink_private.jobs set status='running',attempts=2,lease_token=lease,lease_until=clock_timestamp()+interval '5 minutes'
    where id=jid;
   payload:=jsonb_set(payload,'{lease_token}',to_jsonb(lease));
   if target.label='cosmic' then
    payload:=jsonb_set(payload,'{_message_template,version}','"manual-whatsapp-v1"');
   end if;
   if target.label='vinyl' then
    perform pg_temp.reject_qr_preparation(payload-'_gift_qr_v1','older workers cannot dispatch a link-only retry for a bound QR card');
   end if;
   retried:=public.fl_production('jobs.prepare',null,payload||'{"_gift_qr_v1":true}');
   perform pg_temp.assert_qr(retried->'delivery'=prepared->'delivery' and retried->>'idempotency_key'=prepared->>'idempotency_key',
    target.label||' retries preserve the original card choice, recipient, exact link, and idempotency key');
  end if;

  if target.label in ('cosmic','free_manual','evening_manual') then
   task:=jsonb_build_object('job_id',jid,'intent','review');
   perform pg_temp.assert_qr(not has_function_privilege('authenticated','public.fl_production(text,uuid,jsonb)','EXECUTE'),
    'browser roles cannot invoke the task directly');
   perform pg_temp.reject_qr_action('admin.delivery.whatsapp_task',buyer,task,'buyer cannot review a task');

   details:=public.fl_production('admin.delivery.whatsapp_task',operator,task);
   perform pg_temp.assert_qr(details->>'status'=case when message_version='manual-whatsapp-v3' then 'ready' else 'pending' end and not (details?'gift_url'),'new tasks are independent of alert acceptance');
   perform public.fl_production('jobs.dispatch',null,payload);
   perform public.fl_production('jobs.finish',null,payload||jsonb_build_object('success',true,
    'provider_reference','qr-task-'||jid,'accepted_at',clock_timestamp()));

   details:=public.fl_production('admin.delivery.whatsapp_task',operator,task);
   perform pg_temp.assert_qr(details->>'status'='ready' and not (details?'gift_url')
    and (details->>'has_qr_card')::boolean=(target.expected_card is not null),'review reports the bound card and withholds the link');
   if target.expected_card is not null then
    perform pg_temp.assert_qr((details->>'can_download_qr')::boolean,'only ready tasks offer the download');
    details:=public.fl_production('admin.delivery.whatsapp_task',operator,jsonb_set(task,'{intent}','"qr"'));
    perform pg_temp.assert_qr(details->>'gift_url'=link and details->>'qr_template'=target.expected_card,'the QR uses the bound link');
    perform pg_temp.reject_qr_action('admin.delivery.whatsapp_task',buyer,jsonb_set(task,'{intent}','"qr"'),
     'buyer cannot use the operator download');
    -- Roll back only the simulated completion, then test supersession on the same ready request.
    begin
     perform public.fl_production('admin.delivery.link_sent',operator,task-'intent');
     perform pg_temp.reject_qr_action('admin.delivery.whatsapp_task',operator,jsonb_set(task,'{intent}','"open"'),'cannot duplicate link after partial send');
     details:=public.fl_production('admin.delivery.whatsapp_task',operator,task);
     perform pg_temp.assert_qr(details->>'link_sent_at' is not null and details->>'status'='ready','QR-only resume');
     perform public.fl_production('admin.delivery.mark_sent',operator,task-'intent');
     perform pg_temp.reject_qr_action('admin.delivery.whatsapp_task',operator,jsonb_set(task,'{intent}','"qr"'),
      'operator cannot download a completed task');
     raise sqlstate 'ZX001';
    exception when sqlstate 'ZX001' then null;
    end;
   else
    perform pg_temp.reject_qr_action('admin.delivery.whatsapp_task',operator,jsonb_set(task,'{intent}','"qr"'),
     'the Our evening download cannot be used for another gift');
   end if;
   task:=jsonb_set(task,'{intent}','"open"');
   details:=public.fl_production('admin.delivery.whatsapp_task',operator,task);
   perform pg_temp.assert_qr(details->>'gift_url'=link
    and (select j.manual_sent_at is null from foreverlink_private.jobs j where j.id=jid),'opening keeps the exact link without marking sent');

   if target.label in ('cosmic','evening_manual') then
    insert into foreverlink_private.jobs(kind,order_id,dedupe_key,payload,created_at)
    values('notification.gift_ready',oid,'superseded-test:'||oid,'{"channel":"whatsapp"}',clock_timestamp());
    perform pg_temp.reject_qr_action('admin.delivery.whatsapp_task',operator,task,'superseded draft');
    perform pg_temp.reject_qr_action('admin.delivery.whatsapp_task',operator,jsonb_set(task,'{intent}','"qr"'),
     'superseded QR download');
    perform pg_temp.reject_qr_action('admin.delivery.mark_sent',operator,task-'intent','superseded completion');
    update foreverlink_private.orders set content_cleanup_started_at=clock_timestamp() where id=oid;
    perform pg_temp.assert_qr((select not (j.delivery_binding?'destination')
     and not (j.delivery_binding->'message_template'?'purchaser_first_name')
     and j.delivery_binding#>>'{message_template,version}'='manual-whatsapp-v3'
     from foreverlink_private.jobs j where j.id=jid),'cleanup removes contact data but retains the message version');
   else
    details:=public.fl_production('admin.delivery.mark_sent',operator,task-'intent');
    perform pg_temp.assert_qr((details->>'marked_sent')::boolean,'the operator can mark the opened task sent');
    details:=public.fl_production('admin.delivery.mark_sent',operator,task-'intent');
    perform pg_temp.assert_qr((details->>'duplicate')::boolean,'duplicate completion is idempotent');
    details:=public.fl_production('admin.delivery.whatsapp_task',operator,jsonb_set(task,'{intent}','"review"'));
    perform pg_temp.assert_qr(details->>'status'='sent','review reports the operator-confirmed status');
    perform public.fl_production_before_whatsapp_queue('delivery.update',buyer,jsonb_build_object(
     'order_id',oid,'request_key','qr-fixture-contact-correction','delivery',jsonb_build_object('whatsapp','+12025550123')
    ));
    begin
     perform public.fl_production('admin.delivery.whatsapp_task',operator,jsonb_set(task,'{intent}','"review"'));
     raise exception 'A prior revision returned task details';
    exception when sqlstate 'P0001' then
     perform pg_temp.assert_qr(sqlerrm like '%no longer current%','a contact correction invalidates the old task');
    end;
   end if;
  end if;
 end loop;
end $$;

rollback;
