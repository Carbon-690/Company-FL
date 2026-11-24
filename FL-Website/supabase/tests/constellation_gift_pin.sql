-- Synthetic local regression. Run in a transaction and roll back all fixtures.
begin;

create function pg_temp.assert_pin(ok boolean, label text) returns void language plpgsql as $$
begin
  if ok is distinct from true then raise exception 'Assertion failed: %', label; end if;
end $$;

create function pg_temp.expect_pin_denial(statement text, label text) returns void language plpgsql as $$
begin
  begin execute statement;
  exception when sqlstate 'P0001' then return;
  end;
  raise exception 'Expected denial: %', label;
end $$;

insert into auth.users(id,instance_id,aud,role,email,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,is_anonymous)
values
 ('f4980000-0000-4000-8000-000000000001','00000000-0000-0000-0000-000000000000',
  'authenticated','authenticated','constellation-pin-owner@example.invalid',now(),'{}','{}',false),
 ('f4980000-0000-4000-8000-000000000002','00000000-0000-0000-0000-000000000000',
  'authenticated','authenticated','constellation-pin-other@example.invalid',now(),'{}','{}',false);

insert into foreverlink_private.products(id,slug,title,template_key,template_version,kind,price_minor,currency,hosting_months,published)
values ('constellation-pin-fixture','constellation-pin-fixture','Constellation PIN fixture','night-sky-love',2,'paid',12900,'INR',6,false);

update foreverlink_private.template_releases
set enabled=true, verified_at=coalesce(verified_at,now()),
    release_identity=case when release_identity='pending-publication' then 'constellation-pin-fixture' else release_identity end
where template_key='night-sky-love' and template_version=2 and not enabled;

do $$
declare
  owner_id constant uuid:='f4980000-0000-4000-8000-000000000001';
  other_id constant uuid:='f4980000-0000-4000-8000-000000000002';
  original_pin constant text:='pbkdf2-sha256$600000$'||repeat('a',32)||'$'||repeat('b',64);
  replacement_pin constant text:='pbkdf2-sha256$600000$'||repeat('c',32)||'$'||repeat('d',64);
  token constant text:=encode(extensions.gen_random_bytes(32),'hex');
  session_hash constant text:=encode(extensions.gen_random_bytes(32),'hex');
  artifact_hash constant text:=encode(extensions.digest(token,'sha256'),'hex');
  oid uuid;
  order_ref jsonb;
  result jsonb;
  inspect_args jsonb;
  open_args jsonb;
  link text;
begin
  perform pg_temp.assert_pin(not has_function_privilege('authenticated','public.fl_production_before_gift_delivery(text,uuid,jsonb)','EXECUTE'),
    'internal order procedure stays private');

  insert into foreverlink_private.orders(product_id,product_title,template_key,template_version,kind,
   purchaser_id,current_owner_id,request_subject,request_key,amount_minor,currency,status,hosting_months)
  values ('constellation-pin-fixture','Constellation PIN fixture','night-sky-love',2,'paid',owner_id,owner_id,
   'constellation-pin-test','constellation-pin-test',12900,'INR','PAYMENT_PENDING',6)
  returning id into oid;
  insert into foreverlink_private.personalizations(order_id,schema_version,data)
  values (oid,2,'{}');

  order_ref:=jsonb_build_object('order_id',oid);
  result:=public.fl_production('personalizations.update',owner_id,
    order_ref||jsonb_build_object('schema_version',2,'data','{"recipient":"Sample"}'::jsonb,'_pin_hash',original_pin));
  perform pg_temp.assert_pin(result#>>'{personalization,has_pin}'='true','buyer can set a PIN on a draft');
  perform public.fl_production('personalizations.update',owner_id,
    order_ref||jsonb_build_object('schema_version',2,'data','{"recipient":"Sample","story":"A sample story."}'::jsonb));
  result:=public.fl_production('personalizations.get',owner_id,order_ref);
  perform pg_temp.assert_pin(result#>>'{personalization,has_pin}'='true' and position(original_pin in result::text)=0,
    'saving other content keeps the PIN and the buyer response omits its hash');

  -- Capture and release are independent of this test. Use a synthetic released snapshot.
  update foreverlink_private.personalizations set locked_at=now(),submitted_at=now() where order_id=oid;
  insert into foreverlink_private.payments(order_id,payer_id,purpose,amount_minor,currency,status,provider_mode,provider_payment_id,paid_at)
  values (oid,owner_id,'purchase',12900,'INR','captured','live','constellation-pin-fixture-payment',now());
  insert into foreverlink_private.artifacts(order_id,template_key,template_version,delivery_mode,template_release_identity,
    generated_at,released_at,share_token_hash,token_secret_id,private_payload,media_manifest)
  select oid,template_key,template_version,'dynamic_template',release_identity,now(),now(),artifact_hash,
    vault.create_secret(token,'constellation_pin_fixture_'||oid),'{"recipient":"Sample","story":"A sample story.","photos":[],"dates":[]}','[]'
  from foreverlink_private.template_releases where template_key='night-sky-love' and template_version=2;
  update foreverlink_private.orders set status='READY',fulfilment_status='released',submitted_at=now(),paid_at=now(),ready_at=now(),
    released_at=now(),expires_at=now()+interval '6 months',retention_until=now()+interval '6 months'+interval '7 days' where id=oid;

  link:=public.fl_gift('gifts.link',owner_id,order_ref)->>'url';
  inspect_args:=jsonb_build_object('_share_hash',artifact_hash,'_client_hash',repeat('e',64),
    '_template_key','night-sky-love','_template_version',2);
  result:=public.fl_gift('recipient.inspect',null,inspect_args);
  perform pg_temp.assert_pin(result->>'pin_hash'=original_pin,'recipient inspection sees the saved hash');
  open_args:=inspect_args||jsonb_build_object('_epoch',result->>'epoch','_session_hash',session_hash);
  perform pg_temp.expect_pin_denial(format('select public.fl_gift(''recipient.open'',null,%L::jsonb)',open_args),
    'protected gift requires the inspected hash at the trusted recipient boundary');
  perform public.fl_gift('recipient.open',null,open_args||jsonb_build_object('_pin_hash',original_pin));

  perform pg_temp.expect_pin_denial(format('select public.fl_production(''orders.pin.update'',%L,%L::jsonb)',
    other_id,order_ref||jsonb_build_object('_pin_hash',replacement_pin)),'another buyer cannot change the PIN');
  result:=public.fl_production('orders.pin.update',owner_id,order_ref||jsonb_build_object('_pin_hash',replacement_pin));
  perform pg_temp.assert_pin(result->>'has_pin'='true','owner can change the PIN on a released gift');
  perform pg_temp.expect_pin_denial(format('select public.fl_gift(''recipient.session'',null,%L::jsonb)',
    jsonb_build_object('_session_hash',session_hash)),'PIN change closes the previous recipient session');
  perform pg_temp.expect_pin_denial(format('select public.fl_gift(''recipient.open'',null,%L::jsonb)',
    open_args||jsonb_build_object('_pin_hash',original_pin)),'PIN change rejects stale inspection data');
  result:=public.fl_gift('recipient.inspect',null,inspect_args);
  perform pg_temp.assert_pin(result->>'pin_hash'=replacement_pin,'recipient inspection sees the replacement hash');

  result:=public.fl_production('orders.pin.update',owner_id,order_ref||'{"_pin_hash":null}'::jsonb);
  perform pg_temp.assert_pin(result->>'has_pin'='false','owner can remove the optional PIN');
  perform pg_temp.assert_pin(public.fl_gift('gifts.link',owner_id,order_ref)->>'url'=link,
    'PIN changes keep the original gift link');
end $$;

rollback;
