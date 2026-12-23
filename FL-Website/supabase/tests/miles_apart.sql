-- Synthetic database contract. No provider calls, customer data or persistent changes.
begin;
insert into auth.users(id,instance_id,aud,role,email,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,is_anonymous)
values ('f4980000-0000-4000-8000-000000000081','00000000-0000-0000-0000-000000000000',
  'authenticated','authenticated','miles-owner@example.invalid',now(),'{}','{}',false);
insert into foreverlink_private.products(id,slug,title,template_key,template_version,kind,price_minor,currency,hosting_months,published)
values ('miles-fixture','miles-fixture','Miles Apart fixture','miles-apart',2,'paid',10000,'INR',6,false);

do $$
declare
  owner_id constant uuid:='f4980000-0000-4000-8000-000000000081';
  issued timestamptz:=now()-interval '7 months'; inspect_args jsonb; result jsonb;
  oid uuid; other_order uuid; ids uuid[]:='{}'; target uuid; payload jsonb; bad jsonb; k text;
begin
  for i in 1..2 loop
    insert into foreverlink_private.orders(product_id,product_title,template_key,template_version,kind,
      purchaser_id,current_owner_id,request_subject,request_key,amount_minor,currency,status,hosting_months,operational_delivery)
    values ('miles-fixture','Miles Apart fixture','miles-apart',2,'paid',owner_id,owner_id,
      'miles-test','miles-test-'||i,10000,'INR','PAYMENT_PENDING',6,'{"email":"test@example.invalid"}')
    returning id into target;
    insert into foreverlink_private.personalizations(order_id,schema_version,data) values (target,2,'{}');
    if i=1 then oid:=target; else other_order:=target; end if;
  end loop;
  for i in 1..7 loop
    ids:=array_append(ids,gen_random_uuid());
    target:=case when i in (4,7) then other_order else oid end;
    insert into foreverlink_private.uploads(id,order_id,path,filename,content_type,size_bytes,status,verified_at,upload_expires_at)
    values(ids[i],target,'orders/'||target||'/'||ids[i],'synthetic-file',
      case when i>=5 then 'audio/mpeg' else 'image/jpeg' end,32,'ready',now(),now()-interval '1 minute');
  end loop;
  payload:=jsonb_build_object('recipient','Jo','sender','Lee','message','A letter','final_message','Good night',
    'heading','Missing you','days_until','0','days_together','1762','album',array['date','upload','last'],
    'captions',array['C','A','B'],'notes',array['Third','First','Second'],'promises',array['x','y','z','a','b'],
    'photos',array[ids[3]]);
  perform foreverlink_private.validate_personalization(oid,payload,2,true);
  perform foreverlink_private.validate_personalization(oid,payload||'{"album":["date","car","last"],"photos":[]}',2,true);
  perform foreverlink_private.validate_personalization(oid,'{"heading":"short draft"}',2,false);
  perform foreverlink_private.validate_personalization(oid,payload||'{"promises":["A hug"]}',2,true);
  for k in select jsonb_object_keys(payload) loop
    begin
      perform foreverlink_private.validate_personalization(oid,payload-k,2,true);
    exception when sqlstate 'P0001' then continue;
    end;
    raise exception 'Missing required field accepted: %', k;
  end loop;
  if foreverlink_private.product_payload('miles-apart',payload) ? 'music' then
    raise exception 'Default soundtrack changed the original payload';
  end if;
  for bad in select * from (values
    (jsonb_build_object('music',ids[5:6])),
    (jsonb_build_object('music',array[ids[7]])),
    (jsonb_build_object('music',array[ids[1]])),
    ('{"music":["https://example.invalid/song.mp3"]}'::jsonb),
    ('{"photos":[]}'::jsonb), ('{"album":["date","upload"]}'::jsonb),
    ('{"album":["date","car","last","goodbye","upload","upload"]}'::jsonb),
    ('{"album":["custom","upload","last"]}'::jsonb),
    (jsonb_build_object('photos',array[ids[4]])),(jsonb_build_object('photos',array[ids[5]])),
    (jsonb_build_object('attachment',ids[3])),(jsonb_build_object('attachment',ids[4])),
    (jsonb_build_object('attachment',ids[5])),('{"days_until":"-1"}'::jsonb), ('{"days_together":"1.2"}'::jsonb),
    ('{"notes":["short"]}'::jsonb),('{"promises":[]}'::jsonb), ('{"promises":[" "]}'::jsonb),
    ('{"promises":["a","b","c","d","e","f"]}'::jsonb),
    (jsonb_build_object('heading',repeat('x',33))),(jsonb_build_object('final_message',repeat('x',241))),
    ('{"extra":"not allowed"}'::jsonb)
  ) as invalid(patch) loop
    begin
      perform foreverlink_private.validate_personalization(oid,payload||bad,2,true);
    exception when sqlstate 'P0001' then continue;
    end;
    raise exception 'Invalid miles content accepted: %', bad;
  end loop;
  payload:=payload||jsonb_build_object('promises',array['First','Last'],'music',array[ids[5]],'attachment',ids[1]);
  perform public.fl_production('personalizations.update',owner_id,jsonb_build_object('order_id',oid,'schema_version',2,'data',payload));
  perform public.fl_production('personalizations.lock',owner_id,jsonb_build_object('order_id',oid));
  perform public.fl_gift('gifts.prepare',owner_id,jsonb_build_object('order_id',oid));
  if not exists(select from foreverlink_private.artifacts where order_id=oid and released_at is null
    and private_payload->'promises'='["First","Last"]'::jsonb
    and private_payload#>>'{photos,0,id}'=ids[3]::text and private_payload#>>'{captions,0}'='C'
    and private_payload#>>'{notes,0}'='Third' and jsonb_array_length(media_manifest)=3 and media_manifest#>>'{1,id}'=ids[1]::text
    and private_payload#>>'{music,0,id}'=ids[5]::text and media_manifest#>>'{2,id}'=ids[5]::text) then
    raise exception 'Prepared content did not retain its private photo order';
  end if;
  -- An otherwise eligible, fully prepared snapshot whose entire hosting
  -- period has already elapsed. Existing order deadlines stay immutable.
  update foreverlink_private.template_releases
    set enabled=true, verified_at=now(), release_identity='miles-test-release'
    where template_key='miles-apart' and template_version=2 and not enabled;
  insert into foreverlink_private.payments(order_id,payer_id,purpose,amount_minor,currency,status,provider_mode,provider_payment_id,paid_at)
    values (oid,owner_id,'purchase',10000,'INR','captured','live','miles-test-fixture',issued);
  update foreverlink_private.artifacts a set released_at=issued, generated_at=issued,
    template_release_identity=r.release_identity
    from foreverlink_private.template_releases r where a.order_id=oid
      and r.template_key='miles-apart' and r.template_version=2;
  update foreverlink_private.orders set status='READY',fulfilment_status='released',paid_at=issued,ready_at=issued,
    released_at=issued,expires_at=issued+interval '6 months',retention_until=issued+interval '6 months'+interval '7 days'
    where id=oid;
  select jsonb_build_object('_share_hash',share_token_hash,'_client_hash',repeat('e',64),
    '_template_key','miles-apart','_template_version',2) into inspect_args
    from foreverlink_private.artifacts where order_id=oid;
  result:=public.fl_gift('recipient.inspect',null,inspect_args);
  if result->>'denied' is distinct from 'true' then raise exception 'Expired link accepted'; end if;
end $$;
rollback;
