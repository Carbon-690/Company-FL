-- Focused single-cover contract/authorization checks. Run after the single-cover migration.
begin;
create function pg_temp.cover_assert(ok boolean,message text) returns void language plpgsql as $$ begin
 if ok is distinct from true then raise exception 'FAIL: %',message; end if;
end $$;
create function pg_temp.cover_reject(action text,actor uuid,payload jsonb) returns void language plpgsql as $$ begin
 begin perform public.fl_catalog_media(action,actor,payload); exception when sqlstate 'P0001' then return; end;
 raise exception 'FAIL: accepted %',action;
end $$;
insert into auth.users(id,instance_id,aud,role,email,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,is_anonymous,created_at,updated_at) values
 ('f6000000-0000-4000-8000-000000000001','00000000-0000-0000-0000-000000000000','authenticated','authenticated','cover-admin@example.invalid',now(),'{}','{}',false,now(),now()),
 ('f6000000-0000-4000-8000-000000000002','00000000-0000-0000-0000-000000000000','authenticated','authenticated','cover-customer@example.invalid',now(),'{}','{}',false,now(),now());
insert into foreverlink_private.admin_users(user_id) values('f6000000-0000-4000-8000-000000000001');
select pg_temp.cover_assert(not has_function_privilege('anon','public.fl_catalog_media(text,uuid,jsonb)','execute'),'anonymous direct RPC denied');
select pg_temp.cover_assert(not has_function_privilege('authenticated','public.fl_catalog_media(text,uuid,jsonb)','execute'),'browser direct RPC denied');
select pg_temp.cover_assert(has_function_privilege('service_role','public.fl_catalog_media(text,uuid,jsonb)','execute'),'Edge service RPC allowed');
select pg_temp.cover_assert(not has_table_privilege('service_role','foreverlink_private.catalog_media','INSERT'),'service cannot bypass media transitions with direct writes');
select pg_temp.cover_assert((select relrowsecurity from pg_class where oid='foreverlink_private.catalog_media'::regclass),'media RLS enabled');
select pg_temp.cover_assert((select public and file_size_limit=5242880 and allowed_mime_types=array['image/jpeg','image/png','image/webp'] from storage.buckets where id='foreverlink-catalog'),'public isolated size/MIME-limited bucket');
do $$
declare
 admin_id uuid:='f6000000-0000-4000-8000-000000000001'; buyer uuid:='f6000000-0000-4000-8000-000000000002';
 result jsonb; upload jsonb; uploaded_id uuid; old_id uuid; old_url text; action text;
 prep jsonb:='{"product_id":"xxx1","filename":"cover.png","content_type":"image/png","size_bytes":32,"_public_base":"https://db.example"}';
begin
 select id,url into old_id,old_url from foreverlink_private.catalog_media where product_id='xxx1' and status='ready';
 perform pg_temp.cover_assert(old_id is not null,'existing cover retained');
 foreach action in array array['prepare','inspect','complete','update','delete','deleted','pending'] loop
   perform pg_temp.cover_reject('admin.catalog.media.'||action,buyer,prep);
   perform pg_temp.cover_reject('admin.catalog.media.'||action,null,prep);
 end loop;
 perform pg_temp.cover_reject('admin.catalog.media.prepare',admin_id,prep||'{"content_type":"image/svg+xml"}');
 result:=public.fl_catalog_media('admin.catalog.media.prepare',admin_id,prep); upload:=result->'upload'; uploaded_id:=(upload->>'id')::uuid;
 perform pg_temp.cover_assert((select image_url=old_url from foreverlink_private.products where id='xxx1'),'prepare preserves current cover');
 perform pg_temp.cover_reject('admin.catalog.media.prepare',admin_id,prep);
 result:=public.fl_catalog_media('admin.catalog.media.pending',admin_id,'{"product_id":"xxx1"}');
 perform pg_temp.cover_assert(result->'pending_upload'->>'id'=uploaded_id::text,'unfinished upload recoverable after refresh');
 perform pg_temp.cover_reject('admin.catalog.media.complete',admin_id,jsonb_build_object('product_id','xxx1','upload_id',uploaded_id));
 perform pg_temp.cover_assert((select status='ready' from foreverlink_private.catalog_media where id=old_id),'incomplete upload preserves cover');
 insert into storage.objects(bucket_id,name,metadata) values('foreverlink-catalog',upload->>'path','{"size":32,"mimetype":"image/png"}');
 update auth.users set email_confirmed_at=null where id=admin_id;
 perform pg_temp.cover_reject('admin.catalog.media.complete',admin_id,jsonb_build_object('product_id','xxx1','upload_id',uploaded_id));
 update auth.users set email_confirmed_at=now() where id=admin_id;
 result:=public.fl_catalog_media('admin.catalog.media.complete',admin_id,jsonb_build_object('product_id','xxx1','upload_id',uploaded_id));
 perform pg_temp.cover_assert(result->'product'->'cover_image'->>'id'=uploaded_id::text,'replacement is the cover');
 perform pg_temp.cover_assert((select count(*)=1 from foreverlink_private.catalog_media where product_id='xxx1' and status='ready'),'exactly one ready cover');
 perform pg_temp.cover_assert((select status='deleting' from foreverlink_private.catalog_media where id=old_id),'old cover queued for storage cleanup');
 result:=public.fl_catalog_media('admin.catalog.media.complete',admin_id,jsonb_build_object('product_id','xxx1','upload_id',uploaded_id));
 perform pg_temp.cover_assert(result->'product'->'cover_image'->>'id'=uploaded_id::text,'completion retry is idempotent');
 perform pg_temp.cover_reject('admin.catalog.media.inspect',admin_id,jsonb_build_object('product_id','xxx2','upload_id',uploaded_id));
 result:=public.fl_catalog_media('admin.catalog.media.update',admin_id,jsonb_build_object('product_id','xxx1','images',jsonb_build_array(jsonb_build_object('id',uploaded_id,'alt',' New cover '))));
 perform pg_temp.cover_assert(result->'product'->>'image_alt'='New cover','description stays synchronized');
 perform pg_temp.cover_reject('admin.catalog.media.update',admin_id,jsonb_build_object('product_id','xxx1','images',jsonb_build_array(jsonb_build_object('id',uploaded_id,'alt',''),jsonb_build_object('id',old_id,'alt',''))));
 result:=public.fl_catalog_media('admin.catalog.media.delete',admin_id,jsonb_build_object('product_id','xxx1','upload_id',uploaded_id));
 perform pg_temp.cover_assert(result->'product'->'cover_image'='null'::jsonb and result->'product'->>'image_url'='','removal clears cover without restoring an old image');
 perform pg_temp.cover_reject('admin.catalog.media.deleted',admin_id,jsonb_build_object('product_id','xxx1','upload_id',uploaded_id));
 perform pg_temp.cover_assert((select status='deleting' from foreverlink_private.catalog_media where id=uploaded_id),'failed storage cleanup remains retryable');
end $$;
do $$
declare
 admin_id uuid:='f6000000-0000-4000-8000-000000000001';
 prep jsonb:='{"product_id":"xxx2","filename":"cover.webp","content_type":"image/webp","size_bytes":120,"width":960,"thumbnail":{"width":480,"size_bytes":60},"_public_base":"https://db.example"}';
 result jsonb; keys jsonb; primary_path text; thumbnail_path text; published_id uuid;
begin
 perform pg_temp.cover_reject('admin.catalog.media.prepare',admin_id,prep-'thumbnail');
 result:=public.fl_catalog_media('admin.catalog.media.prepare',admin_id,prep);
 published_id:=(result->'upload'->>'id')::uuid;
 keys:=jsonb_build_object('product_id','xxx2','upload_id',published_id);
 primary_path:=result->'upload'->>'path';
 thumbnail_path:=result->'thumbnail'->>'path';
 perform pg_temp.cover_assert(primary_path like '%.webp' and thumbnail_path like '%-thumb.webp','optimized paths are paired');
 insert into storage.objects(bucket_id,name,metadata) values('foreverlink-catalog',primary_path,'{"size":120,"mimetype":"image/webp"}');
 perform pg_temp.cover_reject('admin.catalog.media.complete',admin_id,keys);
 perform pg_temp.cover_assert((select status='pending' from foreverlink_private.catalog_media where id=published_id),'primary alone cannot publish the cover');
 insert into storage.objects(bucket_id,name,metadata) values('foreverlink-catalog',thumbnail_path,'{"size":59,"mimetype":"image/webp"}');
 perform pg_temp.cover_reject('admin.catalog.media.complete',admin_id,keys);
 update storage.objects set metadata='{"size":60,"mimetype":"image/webp"}' where bucket_id='foreverlink-catalog' and name=thumbnail_path;
 result:=public.fl_catalog_media('admin.catalog.media.complete',admin_id,keys);
 perform pg_temp.cover_assert(result->'product'->'cover_image'->>'width'='960'
    and result->'product'->'cover_image'->'thumbnail'->>'width'='480','both verified variants appear in the public projection');
 result:=public.fl_catalog_media('admin.catalog.media.delete',admin_id,keys);
 perform pg_temp.cover_assert(result->>'retained'='true' and result->'paths'='[]'::jsonb,'previously used files are retained');
 perform pg_temp.cover_reject('admin.catalog.media.delete',admin_id,keys||jsonb_build_object('_released_snapshot_at',now()-interval '1 hour'));
 result:=public.fl_catalog_media('admin.catalog.media.delete',admin_id,keys||jsonb_build_object('_released_snapshot_at',clock_timestamp()+interval '1 second'));
 perform pg_temp.cover_assert(jsonb_array_length(result->'paths')=2,'a newer release permits removal of both files');
 perform pg_temp.cover_reject('admin.catalog.media.deleted',admin_id,keys);
end $$;
rollback;
