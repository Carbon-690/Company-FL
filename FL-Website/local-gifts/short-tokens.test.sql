-- Run only on the disposable local stack. No real payment or message is sent.
begin;

create function pg_temp.assert_short_token(ok boolean, label text) returns void language plpgsql as $$
begin
 if ok is distinct from true then raise exception 'Assertion failed: %', label; end if;
end $$;

select pg_temp.assert_short_token(
 public.fl_local_capture('environment.check',null,'{}')='{"local":true,"origin":"https://localhost"}'::jsonb,
 'local synthetic stack is active');
select pg_temp.assert_short_token((select not short_gift_tokens_enabled from foreverlink_private.settings where singleton),
 'issuance starts disabled for a compatible reader rollout');

-- Keep prior workbench visits out of this transaction's quota assertions.
-- Rollback restores the original subjects and their counters.
update foreverlink_private.gift_attempts set subject='fixture-saved:'||subject
where subject like 'short:recipient-open:%';

insert into auth.users(id,instance_id,aud,role,email,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,is_anonymous,created_at,updated_at)
values ('f4960000-0000-4000-8000-000000000007','00000000-0000-0000-0000-000000000000','authenticated','authenticated',
 'short-token-buyer@example.invalid',now(),'{"provider":"email"}','{}',false,now(),now());

do $$
declare
 buyer constant uuid:='f4960000-0000-4000-8000-000000000007';
 fixture record; oid uuid; job_id uuid; photo uuid; photos uuid[]:='{}'; lease uuid;
 data jsonb; result jsonb; open_request jsonb; inspection jsonb; link text; token text;
 legacy_open_request jsonb; unknown_token text:='A0B1cd'; unknown_request jsonb;
begin
 update foreverlink_private.settings set registered_free_enabled=true where singleton;
 for fixture in select * from (values
  ('legacy-paid','xxx2','melody-secret',false,true),
  ('short-paid','xxx2','melody-secret',true,true),
  ('short-free','xxx3','hold-me-close',true,false)
 ) fixtures(label,product,template,short_token,paid) loop
  update foreverlink_private.settings set short_gift_tokens_enabled=fixture.short_token where singleton;
  result:=public.fl_production('orders.draft',buyer,jsonb_build_object(
   'product_id',fixture.product,'request_key',fixture.label||'-short-token-contract',
   'delivery',jsonb_build_object('email','short-token-recipient@example.invalid')));
  oid:=(result#>>'{order,id}')::uuid;
  data:=jsonb_build_object('recipient','Synthetic recipient','message','Local-only gift');
  if fixture.paid then
   data:=data||'{"music":[],"use_existing_songs":true}'::jsonb;
  else
   for i in 1..3 loop
    photo:=gen_random_uuid();
    photos:=array_append(photos,photo);
    insert into foreverlink_private.uploads(id,order_id,path,filename,content_type,size_bytes,status,verified_at)
    values(photo,oid,'orders/'||oid||'/'||photo,'synthetic.jpg','image/jpeg',32,'ready',now());
   end loop;
   data:=data||jsonb_build_object('sender','Synthetic sender','photos',to_jsonb(photos));
  end if;
  perform public.fl_production('personalizations.update',buyer,jsonb_build_object('order_id',oid,'schema_version',2,'data',data));
  perform public.fl_production('personalizations.lock',buyer,jsonb_build_object('order_id',oid));
  if fixture.paid then
   perform public.fl_local_capture('payment.confirm',buyer,jsonb_build_object('order_id',oid,'request_key',fixture.label||'-short-token-payment'));
  end if;
  result:=public.fl_gift('gifts.prepare_internal',null,jsonb_build_object('order_id',oid));
  perform pg_temp.assert_short_token(result->>'viewable'='true',fixture.label||' releases normally');
  link:=public.fl_gift('gifts.link',buyer,jsonb_build_object('order_id',oid))->>'url';
  token:=split_part(link,'#gift=',2);
  open_request:=jsonb_build_object('_client_hash',repeat('a',64),'_template_key',fixture.template,'_template_version',2);
  if fixture.short_token then
   perform pg_temp.assert_short_token(token ~ '^[A-Za-z0-9]{6}$' and length(translate(token,'0123456789',''))=4,
    fixture.label||' issues four letters and two digits');
   perform pg_temp.assert_short_token((select share_token_hash<>encode(extensions.digest(token,'sha256'),'hex')
    from foreverlink_private.artifacts where order_id=oid),fixture.label||' stores a keyed digest');
   perform pg_temp.assert_short_token(exists(select 1 from foreverlink_private.artifacts a
    join foreverlink_private.issued_short_gift_token_hashes h using(share_token_hash) where a.order_id=oid),
    fixture.label||' reserves the code past gift cleanup');
   open_request:=open_request||jsonb_build_object('_short_token',token);
   if token=unknown_token then unknown_token:='B0A1cd'; end if;
  else
   perform pg_temp.assert_short_token(token ~ '^[a-f0-9]{64}$','existing readers can receive a long token before activation');
   open_request:=open_request||jsonb_build_object('_share_hash',encode(extensions.digest(token,'sha256'),'hex'));
   legacy_open_request:=open_request;
  end if;
  inspection:=public.fl_gift('recipient.inspect',null,open_request);
  perform pg_temp.assert_short_token(inspection?'epoch' and inspection->>'pin_hash' is null,fixture.label||' opens without a required PIN');
  result:=public.fl_gift('recipient.open',null,open_request||jsonb_build_object(
   '_epoch',inspection->>'epoch','_pin_hash',inspection->>'pin_hash','_session_hash',encode(extensions.gen_random_bytes(32),'hex')));
  perform pg_temp.assert_short_token(result#>>'{payload,message}'='Local-only gift',fixture.label||' opens the intended gift');
  perform public.fl_gift('gifts.prepare_internal',null,jsonb_build_object('order_id',oid));
  perform pg_temp.assert_short_token(public.fl_gift('gifts.link',buyer,jsonb_build_object('order_id',oid))->>'url'=link,
   fixture.label||' retains its link on repeated preparation');
  select id into strict job_id from foreverlink_private.jobs
  where order_id=oid and kind='notification.gift_ready' and payload->>'channel'='email';
  lease:=gen_random_uuid();
  update foreverlink_private.jobs set status='running',attempts=1,lease_token=lease,lease_until=clock_timestamp()+interval '5 minutes' where id=job_id;
  result:=public.fl_production('jobs.prepare',null,jsonb_build_object(
   'job_id',job_id,'lease_token',lease,'_message_template','{"version":"gift-link-v1"}'::jsonb));
  perform pg_temp.assert_short_token(result#>>'{delivery,gift_url}'=link,fixture.label||' emails the original link');
 end loop;

 perform pg_temp.assert_short_token(not exists(select 1 from foreverlink_private.gift_attempts
  where subject like 'short:recipient-open:%'),'successful lookups do not spend the guess budget');
 unknown_request:=jsonb_build_object('_short_token',unknown_token,'_template_key','hold-me-close','_template_version',2,'_client_hash',repeat('b',64));
 for i in 1..6 loop
  result:=public.fl_gift('recipient.inspect',null,unknown_request);
  perform pg_temp.assert_short_token(result->>'reason'='unavailable','unknown short token uses the unavailable response');
 end loop;
 result:=public.fl_gift('recipient.inspect',null,unknown_request);
 perform pg_temp.assert_short_token(result->>'reason'='rate_limited','unknown attempts spend the client quota');

 update foreverlink_private.gift_attempts set attempts=99 where subject='short:recipient-open:global';
 result:=public.fl_gift('recipient.inspect',null,unknown_request||jsonb_build_object('_client_hash',repeat('c',64)));
 perform pg_temp.assert_short_token(result->>'reason'='unavailable','remaining global allowance permits one lookup');
 result:=public.fl_gift('recipient.inspect',null,open_request||jsonb_build_object('_client_hash',repeat('d',64)));
 perform pg_temp.assert_short_token(result->>'reason'='rate_limited','a different client is subject to the shared short-token quota');
 perform pg_temp.assert_short_token(public.fl_gift('recipient.inspect',null,legacy_open_request)?'epoch',
  'exhausting the short-token quota leaves a previously sent long token usable');
 update foreverlink_private.settings set short_gift_tokens_enabled=false where singleton;
 update foreverlink_private.gift_attempts set window_started_at=clock_timestamp()-interval '1 day 1 second'
 where subject='short:recipient-open:global';
 perform pg_temp.assert_short_token(public.fl_gift('recipient.inspect',null,open_request)?'epoch',
  'after a quota reset, an issued short link works even with new issuance disabled');
end $$;

select 'short gift token rollback checks passed' as result;
rollback;
