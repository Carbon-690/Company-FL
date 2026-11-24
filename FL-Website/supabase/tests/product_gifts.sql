BEGIN;
create function pg_temp.assert_ok(ok boolean,label text) returns void language plpgsql as $$ begin if ok is distinct from true then raise exception 'Assertion failed: %',label; end if; end $$;
create function pg_temp.expect_domain(statement text,label text) returns void language plpgsql as $$ begin begin execute statement; exception when sqlstate 'P0001' then return; end; raise exception 'Expected domain rejection: %',label; end $$;
insert into auth.users(id,instance_id,aud,role,email,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,is_anonymous,created_at,updated_at)
values ('f4920000-0000-4000-8000-000000000001','00000000-0000-0000-0000-000000000000','authenticated','authenticated','product-rollback@example.invalid',now(),'{"provider":"email"}','{}',false,now(),now());
-- Fixture visibility changes are uncommitted and rolled back; deployed code identities stay intact.
update foreverlink_private.settings set registered_free_enabled=true where singleton;
update foreverlink_private.template_releases set enabled=false where template_key in ('promises-i-made','warm-of-kiss','melody-secret','valentine-edition') and template_version=2;
do $$
declare owner_id uuid:='f4920000-0000-4000-8000-000000000001'; product record; oid uuid; ids uuid[]; d jsonb; r jsonb; i integer; actual jsonb; bundled jsonb; incomplete jsonb;
begin
 for product in
  select p.*,mode.use_existing_songs
  from foreverlink_private.products p
  cross join (values(false),(true)) mode(use_existing_songs)
  where p.template_key in ('promises-i-made','warm-of-kiss','melody-secret','valentine-edition')
    and (not mode.use_existing_songs or p.template_key='melody-secret')
  order by mode.use_existing_songs
 loop
  perform pg_temp.assert_ok(product.template_version=2,'new drafts use product version two');
  r:=public.fl_production('orders.draft',owner_id,jsonb_build_object('product_id',product.id,'request_key','product-v2-rollback-'||product.id||'-'||product.use_existing_songs::text,'delivery',jsonb_build_object('email','product-rollback@example.invalid')));
  oid:=(r->'order'->>'id')::uuid;
  perform pg_temp.assert_ok((r->'personalization'->>'schema_version')::int=2,'draft snapshots matching schema');
  ids:='{}';
  for i in 1..case when product.template_key='melody-secret' then 2 else 5 end loop
   ids:=array_append(ids,gen_random_uuid());
   insert into foreverlink_private.uploads(id,order_id,path,filename,content_type,size_bytes,status,verified_at,upload_expires_at)
   values(ids[i],oid,'orders/'||oid||'/'||ids[i],'synthetic-file',case when product.template_key='melody-secret' then 'audio/mpeg' else 'image/jpeg' end,32,'ready',now(),now()-interval '1 minute');
  end loop;
  d:=case product.template_key
   when 'promises-i-made' then jsonb_build_object('recipient','Synthetic recipient','promises',jsonb_build_array('One','Two','Three','Four','Five'),'photos',to_jsonb(ids))
   when 'warm-of-kiss' then jsonb_build_object('photos',to_jsonb(ids))
   when 'melody-secret' then jsonb_build_object('recipient','Synthetic recipient','message','Private confession','instagram','valid.name','music',to_jsonb(ids))
   else jsonb_build_object('recipient','Synthetic recipient','sender','Synthetic sender','message','Private letter','photos',to_jsonb(ids),'first_meeting','2024-02-29','first_date','2024-03-01','proposal_date','2024-04-01','promise','Always','bucket_list','Travel','final_message','Together') end;
  perform foreverlink_private.validate_personalization(oid,'{}',2,false);
  perform pg_temp.expect_domain(format('select foreverlink_private.validate_personalization(%L,%L::jsonb,2,true)',oid,'{}'),'incomplete final rejected');
  perform pg_temp.expect_domain(format('select foreverlink_private.validate_personalization(%L,%L::jsonb,2,false)',oid,(d||'{"unsupported":"x"}'::jsonb)::text),'unsupported fields rejected');
  perform pg_temp.expect_domain(format('select foreverlink_private.validate_personalization(%L,%L::jsonb,2,true)',oid,(d||jsonb_build_object(case when product.template_key='melody-secret' then 'music' else 'photos' end,jsonb_build_array(ids[1],ids[1])))::text),'duplicates rejected');
  if product.template_key='valentine-edition' then
   perform pg_temp.expect_domain(format('select foreverlink_private.validate_personalization(%L,%L::jsonb,2,true)',oid,(d||'{"first_date":"2025-02-30"}'::jsonb)::text),'invalid calendar date rejected');
  end if;
  if product.template_key='promises-i-made' then
   perform pg_temp.expect_domain(format('select foreverlink_private.validate_personalization(%L,%L::jsonb,2,true)',oid,(d||'{"promises":["one"]}'::jsonb)::text),'five promises required');
  end if;
  if product.template_key='melody-secret' then
   perform pg_temp.expect_domain(format('select foreverlink_private.validate_personalization(%L,%L::jsonb,2,true)',oid,(d||'{"instagram":"https://evil.invalid"}'::jsonb)::text),'instagram is a username');
   perform pg_temp.expect_domain(format('select foreverlink_private.validate_personalization(%L,%L::jsonb,2,false)',oid,(d||'{"use_existing_songs":"true"}'::jsonb)::text),'music source requires a JSON boolean');
   perform foreverlink_private.validate_personalization(oid,d||'{"music":[]}'::jsonb,2,true);
   incomplete:=d||'{"music":[],"use_existing_songs":false}'::jsonb;
   perform foreverlink_private.validate_personalization(oid,incomplete,2,false);
   perform pg_temp.expect_domain(format('select foreverlink_private.validate_personalization(%L,%L::jsonb,2,true)',oid,incomplete::text),'custom music mode requires a song before submission');

   bundled:=d||'{"use_existing_songs":true}'::jsonb;
   perform public.fl_production('personalizations.update',owner_id,jsonb_build_object('order_id',oid,'schema_version',2,'data',bundled));
   r:=public.fl_production('personalizations.get',owner_id,jsonb_build_object('order_id',oid));
   perform pg_temp.assert_ok(r#>'{personalization,data}'=bundled,'bundled mode saves the choice and preserves the ordered custom song slots');
   perform foreverlink_private.validate_personalization(oid,bundled,2,true);
   d:=d||jsonb_build_object('use_existing_songs',product.use_existing_songs);
  else
   perform pg_temp.expect_domain(format('select foreverlink_private.validate_personalization(%L,%L::jsonb,2,false)',oid,(d||'{"use_existing_songs":true}'::jsonb)::text),'music source is scoped to Melody Secret');
  end if;
  perform public.fl_production('personalizations.update',owner_id,jsonb_build_object('order_id',oid,'schema_version',2,'data',d));
  perform pg_temp.expect_domain(format('select public.fl_production(''uploads.delete'',%L,%L::jsonb)',owner_id,jsonb_build_object('upload_id',ids[1])::text),'selected file deletion is blocked');
  perform public.fl_production('personalizations.lock',owner_id,jsonb_build_object('order_id',oid));
  r:=public.fl_gift('gifts.prepare',owner_id,jsonb_build_object('order_id',oid));
  perform pg_temp.assert_ok((r->>'prepared')::boolean and not (r->>'released')::boolean,'freeze supported content without publication or payment');
  select private_payload into actual from foreverlink_private.artifacts where order_id=oid;
  perform pg_temp.assert_ok((select jsonb_array_length(media_manifest)=case when product.use_existing_songs then 0 else cardinality(ids) end
    and renderer_version=product.template_key||'/2' from foreverlink_private.artifacts where order_id=oid),'typed frozen manifest contains only media selected for recipients');
  if product.use_existing_songs then
   perform pg_temp.assert_ok(actual->'music'='[]'::jsonb,'bundled mode freezes an empty playlist for the renderer fallback');
  else
   perform pg_temp.assert_ok(actual->case when product.template_key='melody-secret' then 'music' else 'photos' end->0->>'id'=ids[1]::text,'media slot order survives generation');
  end if;
  perform pg_temp.assert_ok(not (actual ? 'use_existing_songs'),'buyer music source flags stay outside the frozen payload');
  perform public.fl_gift('gifts.prepare',owner_id,jsonb_build_object('order_id',oid));
  perform pg_temp.assert_ok((select private_payload=actual from foreverlink_private.artifacts where order_id=oid),'repeat preparation is immutable');
  perform pg_temp.assert_ok((select released_at is null and expires_at is null from foreverlink_private.orders where id=oid),'unpublished or unpaid preparation never starts hosting');
  -- Enable only a synthetic release inside this rollback, then exercise actual release.
  update foreverlink_private.template_releases set enabled=true,verified_at=now(),release_identity=case when release_identity='pending-publication' then 'product-rollback-only' else release_identity end where template_key=product.template_key and template_version=2;
  r:=public.fl_gift('gifts.prepare',owner_id,jsonb_build_object('order_id',oid));
  perform pg_temp.assert_ok((r->>'released')::boolean=(product.kind='free'),'free admission releases; unpaid gifts stay private');
  if product.kind='free' then
   r:=public.fl_gift('gifts.link',owner_id,jsonb_build_object('order_id',oid));
   perform pg_temp.assert_ok(r->>'url' ~ '#gift=[a-f0-9]{64}$','released product produces a recipient link');
   perform pg_temp.assert_ok((select expires_at=released_at+interval '24 hours' from foreverlink_private.orders where id=oid),'free product hosting is exactly 24 hours');
  else
   perform pg_temp.expect_domain(format('select public.fl_gift(''gifts.link'',%L,%L::jsonb)',owner_id,jsonb_build_object('order_id',oid)::text),'unpaid product cannot issue a recipient link');
  end if;
 end loop;
end $$;
select 'product gift rollback checks passed' as result;
rollback;
