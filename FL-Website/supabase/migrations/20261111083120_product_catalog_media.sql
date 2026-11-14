-- Catalogue artwork is public media, isolated from private customer/order uploads.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('foreverlink-catalog','foreverlink-catalog',true,5242880,array['image/jpeg','image/png','image/webp'])
on conflict(id) do update set public=true,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;
-- No storage.objects write policies: only server-authorized, non-upserting signed uploads.
create table foreverlink_private.catalog_media (
 id uuid primary key default gen_random_uuid(),
 product_id text not null references foreverlink_private.products(id) on delete restrict,
 status text not null default 'pending' check(status in ('pending','ready','deleting','deleted')),
 bucket text check(bucket='foreverlink-catalog'),
 path text unique,
 url text not null,
 legacy_url text,
 alt text not null default '' check(char_length(alt)<=300),
 filename text check(char_length(filename) between 1 and 160),
 content_type text check(content_type in ('image/jpeg','image/png','image/webp')),
 size_bytes bigint check(size_bytes between 1 and 5242880),
 position bigint not null default 0,
 created_by uuid references auth.users(id) on delete set null,
 created_at timestamptz not null default now(),
 ready_at timestamptz,
 deleted_at timestamptz,
 check((legacy_url is not null and bucket is null and path is null and url=legacy_url) or
       (legacy_url is null and bucket is not null and path is not null and content_type is not null and size_bytes is not null
        and product_id ~ '^[A-Za-z0-9_-]{1,80}$' and path='products/'||product_id||'/'||id::text||case content_type when 'image/jpeg' then '.jpg' when 'image/png' then '.png' else '.webp' end))
);
create index fl_catalog_media_product on foreverlink_private.catalog_media(product_id,status,position,id);
create index fl_catalog_media_creator on foreverlink_private.catalog_media(created_by);
alter table foreverlink_private.catalog_media enable row level security;
revoke all on foreverlink_private.catalog_media from public,anon,authenticated,service_role;
comment on table foreverlink_private.catalog_media is 'Ordered public catalogue artwork. Legacy URLs retain each product own cover only until the controlled storage import. Deleting records remain retryable until Storage confirms removal.';
insert into foreverlink_private.catalog_media(product_id,status,url,legacy_url,alt,position,ready_at)
select id,'ready',image_url,image_url,left(image_alt,300),0,now() from foreverlink_private.products where nullif(btrim(image_url),'') is not null;

create function foreverlink_private.sync_catalog_cover(product text) returns void
language sql set search_path='' as $$
 update foreverlink_private.products p set
 image_url=coalesce((select m.url from foreverlink_private.catalog_media m where m.product_id=p.id and m.status='ready' order by m.position,m.id limit 1),''),
 image_alt=coalesce((select m.alt from foreverlink_private.catalog_media m where m.product_id=p.id and m.status='ready' order by m.position,m.id limit 1),''),updated_at=now()
 where p.id=product
$$;
revoke all on function foreverlink_private.sync_catalog_cover(text) from public,anon,authenticated,service_role;

create or replace function foreverlink_private.product_projection(p foreverlink_private.products) returns jsonb
language sql stable set search_path='' as $$
 select jsonb_build_object('id',p.id,'slug',p.slug,'title',p.title,'kind',p.kind,'price_minor',p.price_minor,'currency',p.currency,'published',p.published,
 'template_key',p.template_key,'template_version',p.template_version,'tagline',p.tagline,'head_description',p.head_description,'sub_description',p.sub_description,
 'personalization_description',p.personalization_description,'image_url',p.image_url,'image_alt',p.image_alt,'demo_url',p.demo_url,
 'gallery',coalesce((select jsonb_agg(jsonb_build_object('id',m.id,'url',m.url,'alt',m.alt) order by m.position,m.id) from foreverlink_private.catalog_media m where m.product_id=p.id and m.status='ready'),'[]'::jsonb),
 'feature_badges',p.feature_badges,'search_keywords',p.search_keywords,'categories',p.categories,'detail_steps',p.detail_steps,'catalog_label',p.catalog_label,
 'hosting_months',p.hosting_months,'hosting_value',case when p.kind='free' then 24 else p.hosting_months end,'hosting_unit',case when p.kind='free' then 'hours' else 'months' end)
$$;

-- The RPC is callable only by the Edge service. The actor comes from verified Auth,
-- and membership is checked on every operation, including completion and retries.
create function public.fl_catalog_media(p_action text,p_actor uuid default null,p_payload jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 product foreverlink_private.products%rowtype; media foreverlink_private.catalog_media%rowtype;
 image jsonb; item_count integer; ready_count integer; metadata jsonb; extension text; base text;
begin
 if jsonb_typeof(p_payload) is distinct from 'object' or p_action is null then raise exception using errcode='P0001',message='Invalid catalogue request.'; end if;
 if not exists(select 1 from foreverlink_private.admin_users a join auth.users u on u.id=a.user_id where a.user_id=p_actor and a.enabled and u.email_confirmed_at is not null and u.email is not null and not coalesce(u.is_anonymous,false)) then
   raise exception using errcode='P0001',message='Administrator access is required.';
 end if;
 select * into product from foreverlink_private.products where id=p_payload->>'product_id' for update;
 if not found then raise exception using errcode='P0001',message='Product not found.'; end if;
 if p_action='admin.catalog.media.prepare' then
   if p_payload-array['product_id','filename','content_type','size_bytes','_public_base']<>'{}'::jsonb
     or jsonb_typeof(p_payload->'filename') is distinct from 'string' or char_length(btrim(p_payload->>'filename')) not between 1 and 160
     or coalesce(p_payload->>'content_type','') not in ('image/jpeg','image/png','image/webp')
     or jsonb_typeof(p_payload->'size_bytes') is distinct from 'number' or coalesce(p_payload->>'size_bytes','') !~ '^[0-9]{1,7}$'
     or (p_payload->>'size_bytes')::bigint not between 1 and 5242880 or product.id !~ '^[A-Za-z0-9_-]{1,80}$' then
     raise exception using errcode='P0001',message='Choose a JPEG, PNG, or WebP image up to 5 MiB.';
   end if;
   base:=p_payload->>'_public_base';
   if base is null or base !~ '^https://[A-Za-z0-9][A-Za-z0-9.-]*(:[0-9]{1,5})?$' then raise exception using errcode='P0001',message='Catalogue storage is not configured.'; end if;
   select count(*) into item_count from foreverlink_private.catalog_media where product_id=product.id and (status='ready' or (status='pending' and created_at>now()-interval '2 hours'));
   if item_count>=10 then raise exception using errcode='P0001',message='A product can have up to 10 gallery images. Remove an image before uploading another.'; end if;
   media.id:=gen_random_uuid();extension:=case p_payload->>'content_type' when 'image/jpeg' then '.jpg' when 'image/png' then '.png' else '.webp' end;
   media.path:='products/'||product.id||'/'||media.id::text||extension;
   insert into foreverlink_private.catalog_media(id,product_id,bucket,path,url,filename,content_type,size_bytes,created_by)
   values(media.id,product.id,'foreverlink-catalog',media.path,base||'/storage/v1/object/public/foreverlink-catalog/'||media.path,btrim(p_payload->>'filename'),p_payload->>'content_type',(p_payload->>'size_bytes')::bigint,p_actor) returning * into media;
   return jsonb_build_object('upload',jsonb_build_object('id',media.id,'bucket',media.bucket,'path',media.path,'filename',media.filename,'content_type',media.content_type,'size_bytes',media.size_bytes));
 elsif p_action='admin.catalog.media.pending' then
   if p_payload-array['product_id']<>'{}'::jsonb then raise exception using errcode='P0001',message='Unexpected catalogue fields.'; end if;
   return jsonb_build_object('deletions',coalesce((select jsonb_agg(jsonb_build_object('id',m.id,'filename',coalesce(m.filename,'Existing product cover')) order by m.created_at,m.id)
     from foreverlink_private.catalog_media m where m.product_id=product.id and m.status='deleting'),'[]'::jsonb));
 elsif p_action='admin.catalog.media.update' then
   if p_payload-array['product_id','images']<>'{}'::jsonb or jsonb_typeof(p_payload->'images') is distinct from 'array' then raise exception using errcode='P0001',message='Choose each current gallery image exactly once.'; end if;
   item_count:=jsonb_array_length(p_payload->'images');
   select count(*) into ready_count from foreverlink_private.catalog_media where product_id=product.id and status='ready';
   if item_count>10 or item_count<>ready_count then raise exception using errcode='P0001',message='The gallery changed. Refresh and choose each current gallery image exactly once.'; end if;
   for image in select value from jsonb_array_elements(p_payload->'images') loop
     if jsonb_typeof(image) is distinct from 'object' or image-array['id','alt']<>'{}'::jsonb
       or jsonb_typeof(image->'id') is distinct from 'string' or coalesce(image->>'id','') !~ '^[a-fA-F0-9]{8}-[a-fA-F0-9]{4}-[a-fA-F0-9]{4}-[a-fA-F0-9]{4}-[a-fA-F0-9]{12}$'
       or jsonb_typeof(image->'alt') is distinct from 'string' or char_length(btrim(image->>'alt'))>300 then raise exception using errcode='P0001',message='Each gallery image needs a valid identifier and description up to 300 characters.'; end if;
     if not exists(select 1 from foreverlink_private.catalog_media where id=(image->>'id')::uuid and product_id=product.id and status='ready') then raise exception using errcode='P0001',message='The gallery changed. Refresh its current images.'; end if;
   end loop;
   if (select count(distinct (value->>'id')::uuid) from jsonb_array_elements(p_payload->'images'))<>item_count then raise exception using errcode='P0001',message='Choose each current gallery image exactly once.'; end if;
   update foreverlink_private.catalog_media m set alt=btrim(i.value->>'alt'),position=i.ordinality-1 from jsonb_array_elements(p_payload->'images') with ordinality i where m.id=(i.value->>'id')::uuid and m.product_id=product.id;
 else
   if p_payload-array['product_id','upload_id']<>'{}'::jsonb or coalesce(p_payload->>'upload_id','') !~ '^[a-fA-F0-9]{8}-[a-fA-F0-9]{4}-[a-fA-F0-9]{4}-[a-fA-F0-9]{4}-[a-fA-F0-9]{12}$' then raise exception using errcode='P0001',message='Choose a gallery image.'; end if;
   select * into media from foreverlink_private.catalog_media where id=(p_payload->>'upload_id')::uuid and product_id=product.id for update;
   if not found then raise exception using errcode='P0001',message='Gallery image not found.'; end if;
   if p_action='admin.catalog.media.inspect' then
     if media.status not in ('pending','ready') or media.legacy_url is not null then raise exception using errcode='P0001',message='This upload is no longer available.'; end if;
     return jsonb_build_object('upload',jsonb_build_object('id',media.id,'bucket',media.bucket,'path',media.path,'content_type',media.content_type,'size_bytes',media.size_bytes,'status',media.status));
   elsif p_action='admin.catalog.media.complete' then
     if media.status not in ('pending','ready') or media.legacy_url is not null then raise exception using errcode='P0001',message='This upload is no longer available.'; end if;
     select s.metadata into metadata from storage.objects s where s.bucket_id=media.bucket and s.name=media.path;
     if metadata is null or coalesce(metadata->>'size','') !~ '^[0-9]{1,7}$' or (metadata->>'size')::bigint is distinct from media.size_bytes or metadata->>'mimetype' is distinct from media.content_type then raise exception using errcode='P0001',message='Upload the complete image with its selected size and type before completing it.'; end if;
     if media.status='pending' then
       if (select count(*) from foreverlink_private.catalog_media where product_id=product.id and status='ready')>=10 then raise exception using errcode='P0001',message='A product can have up to 10 gallery images.'; end if;
       update foreverlink_private.catalog_media set status='ready',ready_at=now(),position=coalesce((select max(position)+1 from foreverlink_private.catalog_media where product_id=product.id and status='ready'),0) where id=media.id;
     end if;
   elsif p_action='admin.catalog.media.delete' then
     if media.status<>'deleted' then update foreverlink_private.catalog_media set status='deleting' where id=media.id; end if;
     perform foreverlink_private.sync_catalog_cover(product.id);
     insert into foreverlink_private.admin_activity(actor_id,action,target_id,details) values(p_actor,p_action,product.id,jsonb_build_object('upload_id',media.id));
     select * into product from foreverlink_private.products where id=product.id;
     return jsonb_build_object('product',foreverlink_private.product_projection(product),'paths',case when media.path is null then '[]'::jsonb else jsonb_build_array(jsonb_build_object('bucket',media.bucket,'path',media.path)) end);
   elsif p_action='admin.catalog.media.deleted' then
     if media.status not in ('deleting','deleted') then raise exception using errcode='P0001',message='Hide the image before removing its stored file.'; end if;
     if media.path is not null and exists(select 1 from storage.objects where bucket_id=media.bucket and name=media.path) then raise exception using errcode='P0001',message='The stored image still exists. Retry deletion.'; end if;
     update foreverlink_private.catalog_media set status='deleted',deleted_at=coalesce(deleted_at,now()) where id=media.id;
   else raise exception using errcode='P0001',message='Unknown catalogue media action.';
   end if;
 end if;
 perform foreverlink_private.sync_catalog_cover(product.id);
 insert into foreverlink_private.admin_activity(actor_id,action,target_id,details) values(p_actor,p_action,product.id,jsonb_build_object('upload_id',media.id));
 select * into product from foreverlink_private.products where id=product.id;
 return jsonb_build_object('product',foreverlink_private.product_projection(product));
end $$;
revoke all on function public.fl_catalog_media(text,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.fl_catalog_media(text,uuid,jsonb) to service_role;

-- Preserve existing catalogue update behavior and labels, while keeping the cover
-- sourced from the ordered gallery. Legacy alt-text edits update the first item.
do $migration$
declare definition text; old_text text;
begin
 definition:=pg_get_functiondef('public.fl_community(text,uuid,jsonb)'::regprocedure);
 old_text:=$old$if not found then raise exception using errcode='P0001',message='Product not found.'; end if;
   update foreverlink_private.products set
    title=$old$;
 if (length(definition)-length(replace(definition,old_text,'')))/length(old_text)<>1 then raise exception 'Expected one catalogue product update.'; end if;
 definition:=replace(definition,old_text,$new$if not found then raise exception using errcode='P0001',message='Product not found.'; end if;
   if p_payload?'image_url' and p_payload->>'image_url' is distinct from v_product.image_url then raise exception using errcode='P0001',message='Upload or reorder gallery images to change the product cover.'; end if;
   if p_payload?'image_alt' then
     if jsonb_typeof(p_payload->'image_alt') is distinct from 'string' or char_length(btrim(p_payload->>'image_alt'))>300 then raise exception using errcode='P0001',message='Image descriptions can have up to 300 characters.'; end if;
     if not exists(select 1 from foreverlink_private.catalog_media where product_id=v_product.id and status='ready') and btrim(p_payload->>'image_alt')<>'' then raise exception using errcode='P0001',message='Add a gallery image before changing its description.'; end if;
     update foreverlink_private.catalog_media set alt=btrim(p_payload->>'image_alt') where id=(select id from foreverlink_private.catalog_media where product_id=v_product.id and status='ready' order by position,id limit 1);
   end if;
   update foreverlink_private.products set
    title=$new$);
 execute definition;
end;
$migration$;
