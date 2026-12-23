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
  data jsonb; expanded jsonb; question jsonb; bad jsonb;
  frozen jsonb; manifest jsonb; inspected jsonb; result jsonb;
  session_id text; foreign_id uuid; unsupported boolean;
begin
 foreach gift in array array['birthday-airmail','birthday-picnic','a-year-together','girlfriend-board-exam','boyfriend-board-exam'] loop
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
  -- Nine local photos, two MP3s, a disallowed M4A and another order's photo and MP3.
  for i in 1..14 loop
    ids:=array_append(ids,gen_random_uuid());
    target:=case when i>=13 then order_ids[2] else order_ids[1] end;
    insert into foreverlink_private.uploads(id,order_id,path,filename,content_type,size_bytes,status,verified_at,upload_expires_at)
      values(ids[i],target,'orders/'||target||'/'||ids[i],'synthetic-file',
        case when i=12 then 'audio/mp4' when i in (10,11,14) then 'audio/mpeg' else 'image/jpeg' end,
        32,'ready',now(),now()-interval '1 minute');
  end loop;

  oid:=order_ids[1];
  if (select foreverlink_private.delivery_card(o) from foreverlink_private.orders o where o.id=oid)
      is distinct from (case gift when 'birthday-airmail' then 'airmail' when 'birthday-picnic' then 'picnic'
        when 'a-year-together' then 'year' when 'girlfriend-board-exam' then 'girlfriend' else 'boyfriend' end) then
    raise exception 'Wrong delivery artwork for %',gift;
  end if;
  -- Check upload admission separately from the slot validation below.
  foreach mime in array array['image/webp','audio/mpeg','audio/mp4'] loop
    unsupported:=mime='audio/mp4' or (mime='image/webp' and gift like '%-board-exam') or
      (mime='audio/mpeg' and gift='birthday-airmail');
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
  name_limit:=case gift when 'birthday-airmail' then 25 when 'birthday-picnic' then 24 when 'a-year-together' then 24 else 32 end;
  letter_limit:=case when gift like '%-board-exam' then 600 when gift='a-year-together' then 2400 else 3000 end;
  data:='{"recipient":"Rin","sender":"Lee","message":"For you"}';
  if gift='birthday-airmail' then
    data:=data||jsonb_build_object('age','1','photos',ids[1:1],'captions',array['First'],
      'notes',array['One reason'],'plan_titles',array['A','B','C'],'plan_details',array['D','E','F']);
    expanded:=data||jsonb_build_object('age','999','photos',ids[1:8],'captions',array_fill(repeat('c',62),array[8]),
      'notes',array_fill(repeat('n',108),array[5]),'goodbye',repeat('g',68),'sign',repeat('s',100));
    for bad in select value from jsonb_array_elements('[
      {"photos":[],"captions":[]},{"age":"0"},{"age":"01"},{"notes":[]},{"notes":["1","2","3","4","5","6"]},
      {"plan_details":["a","b"]},{"plan_titles":["a","b","c","d"]},{"captions":[" "]}]') loop
      perform pg_temp.reject_story(oid,data||bad,gift||' '||bad::text);
    end loop;
    perform pg_temp.reject_story(oid,data||jsonb_build_object('music',ids[10:10]),gift||' music');
  elsif gift='birthday-picnic' then
    data:=data||'{"photos":[],"captions":[]}';
    perform pg_temp.reject_story(oid,data,gift||' missing age');
    perform pg_temp.reject_story(oid,data||'{"age":""}',gift||' blank age');
    perform pg_temp.reject_story(oid,data||'{"age":"0"}',gift||' zero age');
    perform foreverlink_private.validate_personalization(oid,data||'{"age":""}',2,false);
    data:=data||'{"age":"23"}';
    perform pg_temp.reject_story(oid,data||'{"pose_photos":["art:4","","",""]}',gift||' unknown drawing');
    expanded:=data||jsonb_build_object('age','999','photos',ids[1:8],'captions',array_fill(''::text,array[8]),
      'pose_photos',array['8','art:3','','1'],'sign',repeat('s',80),'ps',repeat('p',270),'caption',repeat('c',52),'ticket_title',repeat('t',35),'ticket_note',repeat('n',110));
    perform pg_temp.reject_story(oid,data||'{"age":"18x"}',gift||' age');
    perform pg_temp.reject_story(oid,data||'{"pose_photos":["1","0","0","0"]}',gift||' missing camera photo');
    perform pg_temp.reject_story(oid,expanded||'{"pose_photos":["1","3","2"]}',gift||' pose count');
    perform pg_temp.reject_story(oid,expanded||'{"pose_photos":["9","3","2","1"]}',gift||' pose range');
    perform pg_temp.reject_story(oid,expanded||'{"pose_photos":[1,2,3,4]}',gift||' pose type');
    perform pg_temp.reject_story(oid,data||'{"ticket_note":"Plan without a title"}',gift||' ticket');
    perform pg_temp.reject_story(oid,data||jsonb_build_object('ticket_title',repeat('t',36)),gift||' title');
  elsif gift='a-year-together' then
    data:=data||jsonb_build_object('year','1000','days','0','plays','0','track','Favourite','intro','Hello','day_note','Other days',
      'stat_values',array['1','2','3','4','5','6'],'stat_notes',array['A','B','C','D','E','F'],'stat_labels',array['a','b','c','d','e','f'],
      'photos',ids[1:5],'titles',array['One','Two','Three','Four','Five'],'months',array['May','June','July','August','September'],
      'captions',array['a','b','c','d','e'],'promises',array['One','Two','Three','Four']);
    expanded:=data||jsonb_build_object('year','2024','days','366','plays','999999','photos',ids[1:6],
      'artist',repeat('a',55),'closing',repeat('x',30),'postscript',repeat('p',29),'captions',array_fill(repeat('c',150),array[5]));
    perform foreverlink_private.validate_personalization(oid,data||'{"year":"9998","days":"365"}',2,true);
    for bad in select value from jsonb_array_elements('[
      {"year":"9999"},{"year":"0999"},{"year":"2025","days":"366"},{"days":"-1"},{"plays":"1000000"},
      {"months":["May","June","July","August","Sept"]},{"stat_notes":["One"]},{"promises":["Only one"]},
      {"postscript":"No sixth photo"}]') loop
      perform pg_temp.reject_story(oid,data||bad,gift||' '||bad::text);
    end loop;
    perform pg_temp.reject_story(oid,data||jsonb_build_object('photos',ids[1:4]),gift||' too few photos');
    perform pg_temp.reject_story(oid,data||jsonb_build_object('photos',ids[1:7]),gift||' too many photos');
  else
    question:='{"question":"Pick one","choices":["A","B"],"answer":"B","dare":"Tell me a joke"}';
    data:=data||jsonb_build_object('questions',jsonb_build_array(question));
    expanded:=data||jsonb_build_object('closing_note',repeat('c',300),'questions',array_fill(
      jsonb_build_object('question',repeat('q',120),'choices',array_fill(repeat('c',60),array[6]),
        'answer','F','reaction',repeat('r',120),'dare',repeat('d',120)),array[20]));
    perform foreverlink_private.validate_personalization(oid,'{"questions":[{"question":"Draft"}]}',2,false);
    perform pg_temp.reject_story(oid,data||'{"questions":[]}',gift||' empty quiz');
    perform pg_temp.reject_story(oid,data||jsonb_build_object('questions',array_fill(question,array[21])),gift||' extra question');
    perform pg_temp.reject_story(oid,data||jsonb_build_object('photos',ids[1:1]),gift||' photo');
    for bad in select value from jsonb_array_elements('[
      {"answer":"C"},{"answer":"a"},{"choices":["a"]},{"choices":["a","b","c","d","e","f","g"]},
      {"choices":["ok",""]},{"choices":[null,"ok"]},{"hidden":true},{"question":false},{"dare":""}]') loop
      perform pg_temp.reject_story(oid,jsonb_set(data,'{questions,0}',question||bad),gift||' '||bad::text);
    end loop;
    perform pg_temp.reject_story(oid,jsonb_set(data,'{questions,0,choices,0}',to_jsonb(repeat('x',61))),gift||' long choice');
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
  if gift<>'birthday-airmail' then
    expanded:=expanded||jsonb_build_object('music',ids[10:10]);
    perform pg_temp.reject_story(oid,data||jsonb_build_object('music',ids[10:11]),gift||' two files');
    perform pg_temp.reject_story(oid,data||jsonb_build_object('music',ids[14:14]),gift||' foreign music');
    perform pg_temp.reject_story(oid,data||jsonb_build_object('music',ids[12:12]),gift||' audio/mp4');
    perform pg_temp.reject_story(oid,data||jsonb_build_object('music',ids[1:1]),gift||' photo in music');
  end if;
  if expanded ? 'photos' then
    perform pg_temp.reject_story(oid,jsonb_set(expanded,'{photos,0}',to_jsonb(ids[13])),gift||' foreign photo');
    perform pg_temp.reject_story(oid,jsonb_set(expanded,'{photos,0}',to_jsonb(ids[11])),gift||' music in photos');
    perform pg_temp.reject_story(oid,jsonb_set(expanded,'{photos,0}',to_jsonb(ids[2])),gift||' repeated photo');
    perform pg_temp.reject_story(oid,expanded||'{"captions":["one"]}',gift||' wrong caption count');
    perform pg_temp.reject_story(oid,expanded||jsonb_build_object('photos',ids[1:9],'captions',array_fill('a'::text,array[9])),gift||' overflow');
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
    foreach foreign_id in array array[ids[13],ids[14],ids[11]] loop
      begin
        perform public.fl_gift('recipient.media',null,jsonb_build_object('_session_hash',session_id,'upload_id',foreign_id));
      exception when sqlstate 'P0001' then continue;
      end;
      raise exception 'Private session accessed another or unused upload for %',gift;
    end loop;
    result:=public.fl_gift('recipient.media',null,jsonb_build_object('_session_hash',session_id,'upload_id',manifest->0->>'id'));
    if result->'upload'->>'id' is distinct from manifest->0->>'id' then raise exception 'Missing prepared file for %',gift; end if;
  end loop;
  raise notice 'Checked %', gift;
 end loop;
end $$;
rollback;
