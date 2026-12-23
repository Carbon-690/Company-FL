-- Synthetic database contract. No provider calls, customer data or persistent changes.
begin;
insert into auth.users(id,instance_id,aud,role,email,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,is_anonymous)
values ('f4980000-0000-4000-8000-000000000082','00000000-0000-0000-0000-000000000000',
  'authenticated','authenticated','story-owner@example.invalid',now(),'{}','{}',false);
do $$
declare
  owner_id constant uuid:='f4980000-0000-4000-8000-000000000082';
  issued timestamptz:=now()-interval '7 months';
  inspect_args jsonb; result jsonb; oid uuid; other_order uuid; target uuid;
  ids uuid[]; payload jsonb; bad jsonb; k text; gift text;
begin
 foreach gift in array array['missing-you-oclock','make-some-wishes','birthday-book'] loop
  insert into foreverlink_private.products(id,slug,title,template_key,template_version,kind,price_minor,currency,hosting_months,published)
    values (gift||'-fixture',gift||'-fixture','Test',gift,2,'paid',6900,'INR',6,false);
  ids:='{}';
  for i in 1..2 loop
    insert into foreverlink_private.orders(product_id,product_title,template_key,template_version,kind,
      purchaser_id,current_owner_id,request_subject,request_key,amount_minor,currency,status,hosting_months,operational_delivery)
    values (gift||'-fixture','Test',gift,2,'paid',owner_id,owner_id,'story-test',gift||'-test-'||i,
      6900,'INR','PAYMENT_PENDING',6,'{"email":"test@example.invalid"}') returning id into target;
    insert into foreverlink_private.personalizations(order_id,schema_version,data) values (target,2,'{}');
    if i=1 then oid:=target; else other_order:=target; end if;
  end loop;
  for i in 1..11 loop
    ids:=array_append(ids,gen_random_uuid());
    target:=case when i in (9,11) then other_order else oid end;
    insert into foreverlink_private.uploads(id,order_id,path,filename,content_type,size_bytes,status,verified_at,upload_expires_at)
    values(ids[i],target,'orders/'||target||'/'||ids[i],'synthetic-file',
      case when i>=10 then 'audio/mpeg' else 'image/jpeg' end,32,'ready',now(),now()-interval '1 minute');
  end loop;
  payload:='{"recipient":"Test","sender":"Friend"}';
  if gift='make-some-wishes' then
    perform foreverlink_private.validate_personalization(oid,payload||jsonb_build_object(
      'message','Five','age','21','photos',ids[1:5],'captions',array['','','','','']),2,true);
    payload:=payload||jsonb_build_object('message','Wishes','photos',ids[2:4],'captions',array['A','','C']);
  elsif gift='birthday-book' then
    payload:=payload||jsonb_build_object('message','Book','opening_note','Open me','photos',ids[1:8],
      'captions',array['One','Two','Three','Four','Five','Six'],'notes',array['a','b','c','d','e','f']);
  end if;
  perform foreverlink_private.validate_personalization(oid,payload,2,true);
  perform foreverlink_private.validate_personalization(oid,'{"recipient":"Draft"}',2,false);
  for k in select jsonb_object_keys(payload) loop
    begin
      perform foreverlink_private.validate_personalization(oid,payload-k,2,true);
    exception when sqlstate 'P0001' then continue;
    end;
    raise exception 'Missing required field % for %',k,gift;
  end loop;
  for bad in select * from (values
    (jsonb_build_object('music',ids[10:11])), (jsonb_build_object('music',array[ids[11]])),
    (jsonb_build_object('music',array[ids[1]])), (jsonb_build_object('recipient',repeat('a',33))),
    (jsonb_build_object('photos',ids[1:2],'captions',array['A','B'])),
    (jsonb_build_object('photos',ids[1:6],'captions',array['A','B','C','D','E','F'])),
    (jsonb_build_object('photos',array[ids[1],ids[1],ids[2]])), (jsonb_build_object('photos',ids[2:9])),
    (jsonb_build_object('photos',array[ids[1],ids[2],ids[9]])), ('{"notes":["x"]}'::jsonb),
    ('{"age":"0"}'::jsonb), ('{"age":"1000"}'::jsonb), ('{"age":23}'::jsonb),
    ('{"captions":[]}'::jsonb), ('{"extra":"invalid"}'::jsonb), ('{"message":""}'::jsonb),
    ('{"opening_note":"  "}'::jsonb), ('{"sender":"  "}'::jsonb)
  ) invalid(patch) loop
    begin
      perform foreverlink_private.validate_personalization(oid,payload||bad,2,true);
    exception when sqlstate 'P0001' then continue;
    end;
    raise exception 'Invalid % payload accepted %',gift,bad;
  end loop;
  if gift<>'make-some-wishes' then
    payload:=payload||jsonb_build_object('music',array[ids[10]]);
  end if;
  perform public.fl_production('personalizations.update',owner_id,jsonb_build_object('order_id',oid,'schema_version',2,'data',payload));
  perform public.fl_production('personalizations.lock',owner_id,jsonb_build_object('order_id',oid));
  perform public.fl_gift('gifts.prepare',owner_id,jsonb_build_object('order_id',oid));
  if not exists(select from foreverlink_private.artifacts where order_id=oid and released_at is null
    and private_payload=foreverlink_private.product_payload(gift,payload)
    and jsonb_array_length(media_manifest)=case gift when 'birthday-book' then 9 when 'make-some-wishes' then 3 else 1 end) then
    raise exception 'Prepared snapshot mismatch for %', gift;
  end if;
  -- An otherwise eligible, fully prepared snapshot whose entire hosting
  -- period has already elapsed. Existing order deadlines stay immutable.
  update foreverlink_private.template_releases
    set enabled=true, verified_at=now(), release_identity=gift||'-release'
    where template_key=gift and template_version=2 and not enabled;
  insert into foreverlink_private.payments(order_id,payer_id,purpose,amount_minor,currency,status,provider_mode,provider_payment_id,paid_at)
    values (oid,owner_id,'purchase',6900,'INR','captured','live',gift||'-payment',issued);
  update foreverlink_private.artifacts a set released_at=issued, generated_at=issued,
    template_release_identity=r.release_identity
    from foreverlink_private.template_releases r where a.order_id=oid
      and r.template_key=gift and r.template_version=2;
  update foreverlink_private.orders set status='READY',fulfilment_status='released',paid_at=issued,ready_at=issued,
    released_at=issued,expires_at=issued+interval '6 months',retention_until=issued+interval '6 months'+interval '7 days'
    where id=oid;
  select jsonb_build_object('_share_hash',share_token_hash,'_client_hash',repeat('e',64),
    '_template_key',gift,'_template_version',2) into inspect_args
    from foreverlink_private.artifacts where order_id=oid;
  result:=public.fl_gift('recipient.inspect',null,inspect_args);
  if result->>'denied' is distinct from 'true' then raise exception 'Expired link accepted'; end if;
 end loop;
end $$;
rollback;
