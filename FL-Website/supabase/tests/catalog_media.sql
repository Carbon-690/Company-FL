-- Focused gallery contract/authorization checks. Run after the gallery migration.
begin;
create function pg_temp.gallery_assert(ok boolean,message text) returns void language plpgsql as $$ begin
 if ok is distinct from true then raise exception 'FAIL: %',message; end if;
end $$;
create function pg_temp.gallery_reject(action text,actor uuid,payload jsonb) returns void language plpgsql as $$ begin
 begin perform public.fl_catalog_media(action,actor,payload); exception when sqlstate 'P0001' then return; end;
 raise exception 'FAIL: accepted %',action;
end $$;
insert into auth.users(id,instance_id,aud,role,email,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,is_anonymous,created_at,updated_at) values
 ('f6000000-0000-4000-8000-000000000001','00000000-0000-0000-0000-000000000000','authenticated','authenticated','gallery-admin@example.invalid',now(),'{}','{}',false,now(),now()),
 ('f6000000-0000-4000-8000-000000000002','00000000-0000-0000-0000-000000000000','authenticated','authenticated','gallery-customer@example.invalid',now(),'{}','{}',false,now(),now());
insert into foreverlink_private.admin_users(user_id) values('f6000000-0000-4000-8000-000000000001');
select pg_temp.gallery_assert(not has_function_privilege('anon','public.fl_catalog_media(text,uuid,jsonb)','execute'),'anonymous direct RPC denied');
select pg_temp.gallery_assert(not has_function_privilege('authenticated','public.fl_catalog_media(text,uuid,jsonb)','execute'),'browser direct RPC denied');
select pg_temp.gallery_assert(has_function_privilege('service_role','public.fl_catalog_media(text,uuid,jsonb)','execute'),'Edge service RPC allowed');
select pg_temp.gallery_assert(not has_table_privilege('service_role','foreverlink_private.catalog_media','INSERT'),'service cannot bypass media transitions with direct writes');
select pg_temp.gallery_assert((select relrowsecurity from pg_class where oid='foreverlink_private.catalog_media'::regclass),'media RLS enabled');
select pg_temp.gallery_assert((select public and file_size_limit=5242880 and allowed_mime_types=array['image/jpeg','image/png','image/webp'] from storage.buckets where id='foreverlink-catalog'),'public isolated size/MIME-limited bucket');
do $$
declare
 admin_id uuid:='f6000000-0000-4000-8000-000000000001'; buyer uuid:='f6000000-0000-4000-8000-000000000002';
 result jsonb; upload jsonb; uploaded_id uuid; old_id uuid; old_url text; images jsonb; action text; i integer;
 prep jsonb:='{"product_id":"xxx1","filename":"cover.png","content_type":"image/png","size_bytes":32,"_public_base":"https://db.example"}';
begin
 select id,url into old_id,old_url from foreverlink_private.catalog_media where product_id='xxx1' and status='ready';
 perform pg_temp.gallery_assert(old_id is not null and (select count(*)=1 from foreverlink_private.catalog_media where product_id='xxx1' and status='ready'),'only own existing cover migrated');
 perform pg_temp.gallery_assert(old_url=(select image_url from foreverlink_private.products where id='xxx1'),'legacy cover retained until import');
 foreach action in array array['prepare','inspect','complete','update','delete','deleted','pending'] loop
   perform pg_temp.gallery_reject('admin.catalog.media.'||action,buyer,prep);
   perform pg_temp.gallery_reject('admin.catalog.media.'||action,null,prep);
 end loop;
 perform pg_temp.gallery_reject('admin.catalog.media.prepare',admin_id,prep||'{"content_type":"image/svg+xml"}');
 perform pg_temp.gallery_reject('admin.catalog.media.prepare',admin_id,prep||'{"size_bytes":5242881}');
 result:=public.fl_catalog_media('admin.catalog.media.prepare',admin_id,prep);upload:=result->'upload';uploaded_id:=(upload->>'id')::uuid;
 perform pg_temp.gallery_assert(upload->>'path'='products/xxx1/'||uploaded_id::text||'.png' and upload->>'bucket'='foreverlink-catalog','immutable generated path');
 perform pg_temp.gallery_assert((select jsonb_array_length(foreverlink_private.product_projection(p)->'gallery')=1 from foreverlink_private.products p where id='xxx1'),'pending upload hidden from projection');
 perform pg_temp.gallery_reject('admin.catalog.media.complete',admin_id,jsonb_build_object('product_id','xxx1','upload_id',uploaded_id));
 insert into storage.objects(bucket_id,name,metadata) values('foreverlink-catalog',upload->>'path','{"size":33,"mimetype":"image/png"}');
 perform pg_temp.gallery_reject('admin.catalog.media.complete',admin_id,jsonb_build_object('product_id','xxx1','upload_id',uploaded_id));
 update storage.objects set metadata='{"size":32,"mimetype":"image/png"}' where name=upload->>'path';
 update auth.users set email_confirmed_at=null where id=admin_id;
 perform pg_temp.gallery_reject('admin.catalog.media.complete',admin_id,jsonb_build_object('product_id','xxx1','upload_id',uploaded_id));
 update auth.users set email_confirmed_at=now() where id=admin_id;
 result:=public.fl_catalog_media('admin.catalog.media.complete',admin_id,jsonb_build_object('product_id','xxx1','upload_id',uploaded_id));
 perform pg_temp.gallery_assert(jsonb_array_length(result->'product'->'gallery')=2 and result->'product'->>'image_url'=old_url,'ready upload appended without changing cover');
 perform pg_temp.gallery_reject('admin.catalog.media.inspect',admin_id,jsonb_build_object('product_id','xxx2','upload_id',uploaded_id));
 images:=jsonb_build_array(jsonb_build_object('id',uploaded_id,'alt','  New cover  '),jsonb_build_object('id',old_id,'alt','Previous cover'));
 result:=public.fl_catalog_media('admin.catalog.media.update',admin_id,jsonb_build_object('product_id','xxx1','images',images));
 perform pg_temp.gallery_assert(result->'product'->>'image_url'='https://db.example/storage/v1/object/public/foreverlink-catalog/'||(upload->>'path') and result->'product'->>'image_alt'='New cover','first image and description become cover');
 perform pg_temp.gallery_assert(result->'product'->'gallery'->0->>'id'=uploaded_id::text,'explicit order preserved');
 perform pg_temp.gallery_assert(exists(select 1 from jsonb_array_elements(public.fl_production('catalog.list',null,'{}')->'products') p where p->>'id'='xxx1' and p->'gallery'=result->'product'->'gallery'),'public catalogue exposes same ready gallery');
 perform pg_temp.gallery_assert(exists(select 1 from jsonb_array_elements(public.fl_production('admin.overview',admin_id,'{}')->'products') p where p->>'id'='xxx1' and p->'gallery'=result->'product'->'gallery'),'admin overview exposes same gallery');
 perform pg_temp.gallery_reject('admin.catalog.media.update',admin_id,jsonb_build_object('product_id','xxx1','images',jsonb_build_array(images->0,images->0)));
 perform pg_temp.gallery_reject('admin.catalog.media.update',admin_id,jsonb_build_object('product_id','xxx1','images',jsonb_build_array(images->0)));
 perform pg_temp.gallery_reject('admin.catalog.media.update',admin_id,jsonb_build_object('product_id','xxx1','images',jsonb_build_array(jsonb_build_object('id',uploaded_id,'alt',repeat('a',301)),images->1)));
 begin
   perform public.fl_production('admin.catalog.update',admin_id,'{"product_id":"xxx1","image_url":"https://other.invalid/cover.png"}');raise exception 'FAIL: cover desynchronized';
 exception when sqlstate 'P0001' then if sqlerrm like 'FAIL:%' then raise; end if;end;
 perform public.fl_production('admin.catalog.update',admin_id,'{"product_id":"xxx1","image_alt":"Synced legacy editor"}');
 perform pg_temp.gallery_assert((select alt='Synced legacy editor' from foreverlink_private.catalog_media where id=uploaded_id),'legacy alt edit stays synchronized');
 result:=public.fl_catalog_media('admin.catalog.media.delete',admin_id,jsonb_build_object('product_id','xxx1','upload_id',uploaded_id));
 perform pg_temp.gallery_assert(jsonb_array_length(result->'product'->'gallery')=1 and result->'product'->>'image_url'=old_url,'delete hides image before storage removal and promotes cover');
 perform pg_temp.gallery_reject('admin.catalog.media.deleted',admin_id,jsonb_build_object('product_id','xxx1','upload_id',uploaded_id));
 perform pg_temp.gallery_assert((select status='deleting' from foreverlink_private.catalog_media where id=uploaded_id),'failed storage removal stays retryable');
 result:=public.fl_catalog_media('admin.catalog.media.pending',admin_id,'{"product_id":"xxx1"}');
 perform pg_temp.gallery_assert(result=jsonb_build_object('deletions',jsonb_build_array(jsonb_build_object('id',uploaded_id,'filename','cover.png'))),'pending removals recover identity and filename without storage paths after refresh');
 result:=public.fl_catalog_media('admin.catalog.media.pending',admin_id,'{"product_id":"xxx2"}');
 perform pg_temp.gallery_assert(result='{"deletions":[]}'::jsonb,'pending removals isolated by product');
 result:=public.fl_catalog_media('admin.catalog.media.delete',admin_id,jsonb_build_object('product_id','xxx1','upload_id',uploaded_id));
 perform pg_temp.gallery_assert(jsonb_array_length(result->'paths')=1,'retry retains exact stored object path');
 delete from storage.objects where name=upload->>'path';
 perform public.fl_catalog_media('admin.catalog.media.deleted',admin_id,jsonb_build_object('product_id','xxx1','upload_id',uploaded_id));
 perform pg_temp.gallery_assert((select status='deleted' from foreverlink_private.catalog_media where id=uploaded_id),'storage removal confirmed');
 result:=public.fl_catalog_media('admin.catalog.media.pending',admin_id,'{"product_id":"xxx1"}');
 perform pg_temp.gallery_assert(result='{"deletions":[]}'::jsonb,'completed removal no longer offered for retry');
 perform public.fl_catalog_media('admin.catalog.media.delete',admin_id,jsonb_build_object('product_id','xxx1','upload_id',old_id));
 result:=public.fl_catalog_media('admin.catalog.media.deleted',admin_id,jsonb_build_object('product_id','xxx1','upload_id',old_id));
 perform pg_temp.gallery_assert(result->'product'->'gallery'='[]'::jsonb and result->'product'->>'image_url'='' and result->'product'->>'image_alt'='','last deletion clears cover without unrelated artwork fallback');
 for i in 1..10 loop perform public.fl_catalog_media('admin.catalog.media.prepare',admin_id,prep);end loop;
 perform pg_temp.gallery_reject('admin.catalog.media.prepare',admin_id,prep);
end $$;
rollback;
