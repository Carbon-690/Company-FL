-- Run only against the isolated local database. Both orders and all delivery jobs roll back.
begin;
insert into auth.users(id,instance_id,aud,role,email,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,is_anonymous)
values ('f4980000-0000-4000-8000-000000000083','00000000-0000-0000-0000-000000000000',
  'authenticated','authenticated','story-fixture@example.invalid',now(),'{}','{}',false);

create function pg_temp.reject_story(oid uuid, data jsonb, label text, final boolean default true)
returns void language plpgsql as $$
begin
  begin
    perform foreverlink_private.validate_personalization(oid,data,2,final);
  exception when sqlstate 'P0001' then return;
  end;
  raise exception 'Expected rejection for %',label;
end $$;

do $$
declare
  buyer constant uuid:='f4980000-0000-4000-8000-000000000083';
  issued constant timestamptz:=now()-interval '7 months';
  gift text; k text; product text; mime text; name_limit int; letter_limit int;
  order_ids uuid[]; ids uuid[]; oid uuid; target uuid; n int;
  data jsonb; expanded jsonb; bad jsonb;
  frozen jsonb; manifest jsonb; inspected jsonb; result jsonb;
  session_id text; foreign_id uuid; unsupported boolean;
begin
 foreach gift in array array['all-our-sundays', 'for-those-days', 'the-rose-i-kept', 'im-sorry-for-her', 'im-sorry-for-him'] loop
  -- Existing isolated fixtures can already have a listing and a verified local identity.
  select id into product from foreverlink_private.products
    where slug=gift and template_key=gift and template_version=2;
  if product is null then
    product:=gift||'-fixture';
    insert into foreverlink_private.products(id,slug,title,template_key,template_version,kind,price_minor,currency,hosting_months,published)
      values(product,gift,'Test',gift,2,'paid',6900,'INR',6,false);
  end if;
  update foreverlink_private.template_releases
    set enabled=true,verified_at=now(),release_identity=gift||'-rollback'
    where template_key=gift and template_version=2 and not enabled and release_identity='pending-publication';

  order_ids:='{}';
  for i in 1..2 loop
    insert into foreverlink_private.orders(product_id,product_title,template_key,template_version,kind,
      purchaser_id,current_owner_id,request_subject,request_key,amount_minor,currency,status,hosting_months,operational_delivery)
    values(product,'Test',gift,2,'paid',buyer,buyer,'story-fixture',gift||'-test-'||i,
      6900,'INR','PAYMENT_PENDING',6,'{"email":"gift@example.invalid"}') returning id into oid;
    order_ids:=array_append(order_ids,oid);
    insert into foreverlink_private.personalizations(order_id,schema_version,data) values(oid,2,'{}');
  end loop;
  ids:='{}';
  -- Thirteen local photos, two MP3s, a disallowed M4A and another order's photo and MP3.
  for i in 1..18 loop
    ids:=array_append(ids,gen_random_uuid());
    target:=case when i>=17 then order_ids[2] else order_ids[1] end;
    insert into foreverlink_private.uploads(id,order_id,path,filename,content_type,size_bytes,status,verified_at,upload_expires_at)
      values(ids[i],target,'orders/'||target||'/'||ids[i],'synthetic-file',
        case when i=16 then 'audio/mp4' when i in (14,15,18) then 'audio/mpeg' else 'image/jpeg' end,
        32,'ready',now(),now()-interval '1 minute');
  end loop;

  oid:=order_ids[1];
  if (select foreverlink_private.delivery_card(o) from foreverlink_private.orders o where o.id=oid)
      is distinct from (case gift when 'all-our-sundays' then 'sundays' when 'for-those-days' then 'letters'
        when 'the-rose-i-kept' then 'rose' when 'im-sorry-for-her' then 'sorryher' else 'sorryhim' end) then
    raise exception 'Wrong delivery artwork for %',gift;
  end if;
  -- Check upload admission separately from the slot validation below.
  foreach mime in array array['image/webp','audio/mpeg','audio/mp4'] loop
    unsupported:=mime='audio/mp4' or gift='for-those-days' or (mime='image/webp' and gift like 'im-sorry-for-%')
      or (mime='audio/mpeg' and gift='the-rose-i-kept');
    begin
      perform public.fl_production('uploads.prepare',buyer,jsonb_build_object(
        'order_id',oid,'filename','synthetic-file','size_bytes',32,'content_type',mime));
    exception when sqlstate 'P0001' then
      if unsupported then continue; end if;
      raise;
    end;
    if unsupported then
      raise exception 'Invalid upload type % accepted for %',mime,gift;
    end if;
  end loop;
  name_limit:=case when gift like 'im-sorry-for-%' then 32 else 24 end;
  letter_limit:=case gift when 'all-our-sundays' then 130 when 'for-those-days' then 1600 when 'the-rose-i-kept' then 3000 else 1200 end;
  data:='{"recipient":"Rin","sender":"Lee","message":"For you"}';
  if gift='all-our-sundays' then
    data:=data||jsonb_build_object('ending','See you','invite_title','Coffee','dates',array_fill(''::text,array[4]),
      'photos',ids[1:1],'captions',array['']);
    expanded:=data||jsonb_build_object('photos',ids[1:12],'captions',array_fill(repeat('c',55),array[12]),
      'dates',array['One','','Three',''],'invite_when','Monday','invite_where','Cafe','invite_note','Tea','sign','Love');
    perform pg_temp.reject_story(oid,data||'{"dates":["one"]}',gift||' incomplete chapter list');
    perform pg_temp.reject_story(oid,data||jsonb_build_object('invite_title',repeat('a',25)),gift||' long title');
  elsif gift='the-rose-i-kept' then
    data:=data||jsonb_build_object('photos',ids[1:1],'titles',array['First'],'captions',array['Memory'],
      'opening','Hi','beginning','Our day','reasons',array['a','b','c','d','e'],
      'closing','Coffee?','invitation','Tea?','inscription','Keep this');
    expanded:=data||jsonb_build_object('photos',ids[1:4],'titles',array_fill(repeat('t',35),array[4]),
      'captions',array_fill(repeat('c',250),array[4]),'date','Monday');
    perform pg_temp.reject_story(oid,data||'{"reasons":["a","b"," ","d","e"]}',gift||' blank petal');
    perform pg_temp.reject_story(oid,data||'{"titles":["one","two"]}',gift||' orphan title');
    perform pg_temp.reject_story(oid,data||jsonb_build_object('photos',ids[1:5],'titles',array_fill('x'::text,array[5]),
      'captions',array_fill('y'::text,array[5])),gift||' overflow');
  elsif gift='for-those-days' then
    data:=data||jsonb_build_object('intro','Five letters','letters',array['a','b','c','d','e'],
      'occasions',array['aa','bb','cc','dd','ee'],'dates',array_fill(''::text,array[5]),'postscripts',array_fill(''::text,array[5]));
    expanded:=data||jsonb_build_object('letters',array_fill(repeat('x',2400),array[5]),
      'postscripts',array['a','','c','','e'],'dates',array['2024-02-29','','2026-05-01','',''],'sign','Love');
    perform pg_temp.reject_story(oid,data||'{"letters":["one"]}',gift||' four missing letters');
    perform pg_temp.reject_story(oid,data||'{"dates":["2025-02-29","","","",""]}',gift||' non-leap day');
    perform pg_temp.reject_story(oid,data||'{"dates":["2026-04-31","","","",""]}',gift||' invalid date');
    perform pg_temp.reject_story(oid,data||'{"postscripts":["","","",false,""]}',gift||' wrong type');
  else
    data:=data||'{"apology":"Sorry","promise":"Tomorrow"}';
    expanded:=data||jsonb_build_object('responses',array['a','','c','','e'],'notes',array_fill(repeat('n',320),array[5]),
      'answers',array_fill(repeat('a',220),array[6]));
    perform pg_temp.reject_story(oid,data||'{"responses":["one"]}',gift||' incomplete responses');
    perform pg_temp.reject_story(oid,data||jsonb_build_object('answers',array_fill('x'::text,array[7])),gift||' extra answer');
    perform pg_temp.reject_story(oid,data||jsonb_build_object('notes',array_fill(repeat('x',321),array[5])),gift||' long note');
  end if;
  if not data ? 'photos' then
    perform pg_temp.reject_story(oid,data||jsonb_build_object('photos',ids[1:1]),gift||' unexpected photo');
  else
    bad:=data||'{"photos":[],"captions":[]}';
    if data ? 'titles' then bad:=bad||'{"titles":[]}'; end if;
    perform pg_temp.reject_story(oid,bad,gift||' no photos');
  end if;

  perform foreverlink_private.validate_personalization(oid,'{"recipient":"Draft"}',2,false);
  perform foreverlink_private.validate_personalization(oid,data,2,true);
  for k in select jsonb_object_keys(data) loop
    perform pg_temp.reject_story(oid,data-k,gift||' missing '||k);
  end loop;
  perform pg_temp.reject_story(oid,data||'{"extra":"unknown"}',gift||' unknown draft key',false);
  perform pg_temp.reject_story(oid,data||'{"extra":"unknown"}',gift||' unknown key');
  perform pg_temp.reject_story(oid,data||'{"sender":"  "}',gift||' blank name');
  perform pg_temp.reject_story(oid,data||jsonb_build_object('sender',repeat('s',name_limit+1)),gift||' long name');
  perform pg_temp.reject_story(oid,data||jsonb_build_object('message',repeat('m',letter_limit+1)),gift||' long letter');
  expanded:=expanded||jsonb_build_object('sender',repeat('s',name_limit),'message',repeat('m',letter_limit));
  if gift not in ('the-rose-i-kept','for-those-days') then
    expanded:=expanded||jsonb_build_object('music',ids[14:14]);
    perform pg_temp.reject_story(oid,data||jsonb_build_object('music',ids[14:15]),gift||' two files');
    perform pg_temp.reject_story(oid,data||jsonb_build_object('music',ids[18:18]),gift||' foreign music');
    perform pg_temp.reject_story(oid,data||jsonb_build_object('music',ids[16:16]),gift||' audio/mp4');
    perform pg_temp.reject_story(oid,data||jsonb_build_object('music',ids[1:1]),gift||' photo in music');
  else
    perform pg_temp.reject_story(oid,data||jsonb_build_object('music',ids[14:14]),gift||' unexpected music');
  end if;
  if expanded ? 'photos' then
    perform pg_temp.reject_story(oid,jsonb_set(expanded,'{photos,0}',to_jsonb(ids[17])),gift||' foreign photo');
    perform pg_temp.reject_story(oid,jsonb_set(expanded,'{photos,0}',to_jsonb(ids[15])),gift||' music in photos');
    perform pg_temp.reject_story(oid,jsonb_set(expanded,'{photos,0}',to_jsonb(ids[2])),gift||' repeated photo');
    perform pg_temp.reject_story(oid,expanded||'{"captions":["one"]}',gift||' wrong caption count');
    perform pg_temp.reject_story(oid,expanded||jsonb_build_object('photos',ids[1:13],'captions',array_fill('a'::text,array[13])),gift||' overflow');
  end if;
  perform foreverlink_private.validate_personalization(oid,expanded,2,true);

  for i in 1..2 loop
    oid:=order_ids[i];
    -- A second independent purchase, with the minimum fields and an expired hosting period.
    if i=2 then
      if data ? 'photos' then
        n:=jsonb_array_length(data->'photos');
        for j in 1..n loop
          target:=gen_random_uuid();
          insert into foreverlink_private.uploads(id,order_id,path,filename,content_type,size_bytes,status,verified_at)
            values(target,oid,'orders/'||oid||'/'||target,'synthetic.jpg','image/jpeg',32,'ready',now());
          data:=jsonb_set(data,array['photos',(j-1)::text],to_jsonb(target));
        end loop;
      end if;
      expanded:=data||'{"recipient":"Jules","sender":"Sky","message":"A different letter"}';
    end if;
    perform public.fl_production('personalizations.update',buyer,jsonb_build_object('order_id',oid,'schema_version',2,'data',expanded));
    perform public.fl_production('personalizations.lock',buyer,jsonb_build_object('order_id',oid));
    perform public.fl_gift('gifts.prepare',buyer,jsonb_build_object('order_id',oid));
    select private_payload,media_manifest,jsonb_build_object('_share_hash',share_token_hash,'_client_hash',repeat('e',64),
      '_template_key',gift,'_template_version',2) into frozen,manifest,inspected
      from foreverlink_private.artifacts where order_id=oid and released_at is null;
    if not found or frozen-array['photos','music'] is distinct from expanded-array['photos','music']
      or jsonb_array_length(manifest)<>coalesce(jsonb_array_length(expanded->'photos'),0)+coalesce(jsonb_array_length(expanded->'music'),0) then
      raise exception 'Incorrect unpaid preparation for %',gift;
    end if;
    foreach k in array array['photos','music'] loop
      if expanded ? k and (select coalesce(jsonb_agg(value->>'id' order by ord),'[]'::jsonb)
        from jsonb_array_elements(frozen->k) with ordinality as media(value,ord)) is distinct from expanded->k then
        raise exception 'Changed media order for % %',gift,k;
      end if;
    end loop;
    result:=public.fl_gift('recipient.inspect',null,inspected);
    if result->>'denied' is distinct from 'true' then raise exception 'Unpaid gift opened for %',gift; end if;
    insert into foreverlink_private.payments(order_id,payer_id,purpose,amount_minor,currency,status,provider_mode,provider_payment_id,paid_at)
      values(oid,buyer,'purchase',6900,'INR','captured','live',gift||'-fixture-'||i,case when i=1 then now()-interval '6 minutes' else issued end);
    if i=2 then
      -- Bind historical timestamps at creation, keeping already-issued deadlines immutable.
      update foreverlink_private.artifacts set released_at=issued,generated_at=issued where order_id=oid;
      update foreverlink_private.orders set status='READY',fulfilment_status='released',paid_at=issued,ready_at=issued,
        released_at=issued,expires_at=issued+interval '6 months',retention_until=issued+interval '6 months'+interval '7 days'
        where id=oid;
      result:=public.fl_gift('recipient.inspect',null,inspected);
      if result->>'denied' is distinct from 'true' then raise exception 'Expired gift opened for %',gift; end if;
      continue;
    end if;

    update foreverlink_private.orders set status='PAID',paid_at=now()-interval '6 minutes' where id=oid;
    result:=public.fl_gift('gifts.prepare_internal',null,jsonb_build_object('order_id',oid));
    if result->>'released' is distinct from 'true' or result->>'viewable' is distinct from 'true'
      or not exists(select from foreverlink_private.orders where id=oid and expires_at=released_at+interval '6 months') then
      raise exception 'Worker did not release %',gift;
    end if;
    result:=public.fl_gift('recipient.inspect',null,inspected);
    session_id:=encode(extensions.gen_random_bytes(32),'hex');
    result:=public.fl_gift('recipient.open',null,inspected||jsonb_build_object('_epoch',result->>'epoch','_session_hash',session_id));
    if result->'payload' is distinct from frozen then raise exception 'Private gift mismatch for %',gift; end if;
    foreach foreign_id in array array[ids[17],ids[18],ids[15]] loop
      begin
        perform public.fl_gift('recipient.media',null,jsonb_build_object('_session_hash',session_id,'upload_id',foreign_id));
      exception when sqlstate 'P0001' then continue;
      end;
      raise exception 'Private session accessed another or unused upload for %',gift;
    end loop;
    if jsonb_array_length(manifest)>0 then
      result:=public.fl_gift('recipient.media',null,jsonb_build_object('_session_hash',session_id,'upload_id',manifest->0->>'id'));
      if result->'upload'->>'id' is distinct from manifest->0->>'id' then raise exception 'Missing prepared file for %',gift; end if;
    end if;
  end loop;
  raise notice 'Checked %', gift;
 end loop;
end $$;
rollback;
