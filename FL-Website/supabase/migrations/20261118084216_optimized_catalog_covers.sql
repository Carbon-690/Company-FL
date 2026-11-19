-- A cover and its optional responsive thumbnail share one publication state.
alter table foreverlink_private.catalog_media
  add column width integer,
  add column thumbnail_width integer,
  add column thumbnail_size_bytes bigint,
  add column retired_at timestamptz,
  add constraint fl_catalog_cover_dimensions check (
    (width is null and thumbnail_width is null and thumbnail_size_bytes is null)
    or (width is not null and width between 1 and 960 and content_type is not distinct from 'image/webp'
      and ((width <= 480 and thumbnail_width is null and thumbnail_size_bytes is null)
        or (thumbnail_width is not null and thumbnail_width between 1 and 480 and thumbnail_width < width
          and thumbnail_size_bytes is not null and thumbnail_size_bytes between 1 and 5242880)))
  );

-- A previous release can reference any formerly published cover still in Storage.
update foreverlink_private.catalog_media set retired_at=clock_timestamp()
where status='deleting' and ready_at is not null and path is not null;

create function foreverlink_private.catalog_cover_upload(m foreverlink_private.catalog_media) returns jsonb
language sql immutable set search_path='' as $$
  select jsonb_build_object('upload',jsonb_strip_nulls(jsonb_build_object(
    'id',m.id,'bucket',m.bucket,'path',m.path,'filename',m.filename,'content_type',m.content_type,
    'size_bytes',m.size_bytes,'status',m.status,'width',m.width)))
    || case when m.thumbnail_width is null then '{}'::jsonb else jsonb_build_object('thumbnail',jsonb_build_object(
      'id',m.id,'bucket',m.bucket,'path',left(m.path,-5)||'-thumb.webp','content_type',m.content_type,
      'size_bytes',m.thumbnail_size_bytes,'width',m.thumbnail_width)) end
$$;
revoke all on function foreverlink_private.catalog_cover_upload(foreverlink_private.catalog_media) from public,anon,authenticated,service_role;

create or replace function foreverlink_private.product_projection(p foreverlink_private.products) returns jsonb
language sql stable set search_path='' as $$
 select jsonb_build_object('id',p.id,'slug',p.slug,'title',p.title,'kind',p.kind,'price_minor',p.price_minor,'currency',p.currency,'published',p.published,
 'template_key',p.template_key,'template_version',p.template_version,'tagline',p.tagline,'head_description',p.head_description,'sub_description',p.sub_description,
 'personalization_description',p.personalization_description,'image_url',p.image_url,'image_alt',p.image_alt,'demo_url',p.demo_url,
 'cover_image',(select jsonb_strip_nulls(jsonb_build_object('id',m.id,'url',m.url,'alt',m.alt,'width',m.width,
    'thumbnail',case when m.thumbnail_width is not null then jsonb_build_object('url',left(m.url,-5)||'-thumb.webp','width',m.thumbnail_width) end))
    from foreverlink_private.catalog_media m where m.product_id=p.id and m.status='ready' limit 1),
 -- Compatibility for the deployed frontend; this array can contain only the cover.
 'gallery',coalesce((select jsonb_agg(jsonb_build_object('id',m.id,'url',m.url,'alt',m.alt) order by m.position,m.id) from foreverlink_private.catalog_media m where m.product_id=p.id and m.status='ready'),'[]'::jsonb),
 'feature_badges',p.feature_badges,'search_keywords',p.search_keywords,'categories',p.categories,'detail_steps',p.detail_steps,'catalog_label',p.catalog_label,
 'hosting_months',p.hosting_months,'hosting_value',case when p.kind='free' then 24 else p.hosting_months end,'hosting_unit',case when p.kind='free' then 'hours' else 'months' end)
$$;

create or replace function public.fl_catalog_media(p_action text,p_actor uuid default null,p_payload jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 product foreverlink_private.products%rowtype; media foreverlink_private.catalog_media%rowtype;
 image jsonb; item_count integer; ready_count integer; metadata jsonb; extension text; base text;
 thumbnail jsonb; paths jsonb; release_snapshot timestamptz;
begin
 if jsonb_typeof(p_payload) is distinct from 'object' or p_action is null then raise exception using errcode='P0001',message='Invalid catalogue request.'; end if;
 if not exists(select 1 from foreverlink_private.admin_users a join auth.users u on u.id=a.user_id where a.user_id=p_actor and a.enabled and u.email_confirmed_at is not null and u.email is not null and not coalesce(u.is_anonymous,false)) then
   raise exception using errcode='P0001',message='Administrator access is required.';
 end if;
 select * into product from foreverlink_private.products where id=p_payload->>'product_id' and removed_at is null for update;
 if not found then raise exception using errcode='P0001',message='Product not found.'; end if;
 if p_action='admin.catalog.media.prepare' then
   if p_payload-array['product_id','filename','content_type','size_bytes','width','thumbnail','_public_base']<>'{}'::jsonb
     or jsonb_typeof(p_payload->'filename') is distinct from 'string' or char_length(btrim(p_payload->>'filename')) not between 1 and 160
     or coalesce(p_payload->>'content_type','') not in ('image/jpeg','image/png','image/webp')
     or jsonb_typeof(p_payload->'size_bytes') is distinct from 'number' or coalesce(p_payload->>'size_bytes','') !~ '^[0-9]{1,7}$'
     or (p_payload->>'size_bytes')::bigint not between 1 and 5242880 or product.id !~ '^[A-Za-z0-9_-]{1,80}$' then
     raise exception using errcode='P0001',message='Choose a JPEG, PNG, or WebP image up to 5 MiB.';
   end if;
   thumbnail:=p_payload->'thumbnail';
   if p_payload ? 'width' or thumbnail is not null then
     if p_payload->>'content_type'<>'image/webp' or jsonb_typeof(p_payload->'width') is distinct from 'number'
       or coalesce(p_payload->>'width','') !~ '^[0-9]{1,3}$' or (p_payload->>'width')::integer not between 1 and 960 then
       raise exception using errcode='P0001',message='Choose a WebP cover with valid dimensions.';
     end if;
     if thumbnail is null then
       if (p_payload->>'width')::integer>480 then raise exception using errcode='P0001',message='Prepare a storefront thumbnail for this cover.'; end if;
     elsif jsonb_typeof(thumbnail) is distinct from 'object' or thumbnail-array['width','size_bytes']<>'{}'::jsonb
       or jsonb_typeof(thumbnail->'width') is distinct from 'number' or coalesce(thumbnail->>'width','') !~ '^[0-9]{1,3}$'
       or (thumbnail->>'width')::integer not between 1 and 480 or (thumbnail->>'width')::integer>=(p_payload->>'width')::integer
       or jsonb_typeof(thumbnail->'size_bytes') is distinct from 'number' or coalesce(thumbnail->>'size_bytes','') !~ '^[0-9]{1,7}$'
       or (thumbnail->>'size_bytes')::bigint not between 1 and 5242880 then
       raise exception using errcode='P0001',message='Choose a WebP thumbnail with a valid size.';
     end if;
   end if;
   base:=p_payload->>'_public_base';
   if base is null or base !~ '^https://[A-Za-z0-9][A-Za-z0-9.-]*(:[0-9]{1,5})?$' then raise exception using errcode='P0001',message='Catalogue storage is not configured.'; end if;
   -- Serialize replacements under the product row lock. Abandoned uploads stay
   -- retryable for storage cleanup instead of accumulating untracked files.
   update foreverlink_private.catalog_media set status='deleting'
     where product_id=product.id and status='pending' and created_at<=now()-interval '2 hours';
   if exists(select 1 from foreverlink_private.catalog_media where product_id=product.id and status='pending') then
     raise exception using errcode='P0001',message='Finish or discard the current cover upload before starting another.';
   end if;
   media.id:=gen_random_uuid();extension:=case p_payload->>'content_type' when 'image/jpeg' then '.jpg' when 'image/png' then '.png' else '.webp' end;
   media.path:='products/'||product.id||'/'||media.id::text||extension;
   insert into foreverlink_private.catalog_media(id,product_id,bucket,path,url,filename,content_type,size_bytes,created_by,width,thumbnail_width,thumbnail_size_bytes)
   values(media.id,product.id,'foreverlink-catalog',media.path,base||'/storage/v1/object/public/foreverlink-catalog/'||media.path,
     btrim(p_payload->>'filename'),p_payload->>'content_type',(p_payload->>'size_bytes')::bigint,p_actor,
     (p_payload->>'width')::integer,(thumbnail->>'width')::integer,(thumbnail->>'size_bytes')::bigint) returning * into media;
   return foreverlink_private.catalog_cover_upload(media);
 elsif p_action='admin.catalog.media.pending' then
   if p_payload-array['product_id']<>'{}'::jsonb then raise exception using errcode='P0001',message='Unexpected catalogue fields.'; end if;
   return jsonb_build_object('deletions',coalesce((select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('id',m.id,'filename',coalesce(m.filename,'Existing product cover'),'retired_at',m.retired_at)) order by m.created_at,m.id)
     from foreverlink_private.catalog_media m where m.product_id=product.id and m.status='deleting'),'[]'::jsonb),
     'pending_upload',(select jsonb_build_object('id',m.id,'filename',m.filename) from foreverlink_private.catalog_media m where m.product_id=product.id and m.status='pending' limit 1));
 elsif p_action='admin.catalog.media.update' then
   if p_payload-array['product_id','images']<>'{}'::jsonb or jsonb_typeof(p_payload->'images') is distinct from 'array' then raise exception using errcode='P0001',message='Choose the current cover image.'; end if;
   item_count:=jsonb_array_length(p_payload->'images');
   select count(*) into ready_count from foreverlink_private.catalog_media where product_id=product.id and status='ready';
   if item_count>1 or item_count<>ready_count then raise exception using errcode='P0001',message='The cover changed. Refresh and choose the current cover image.'; end if;
   for image in select value from jsonb_array_elements(p_payload->'images') loop
     if jsonb_typeof(image) is distinct from 'object' or image-array['id','alt']<>'{}'::jsonb
       or jsonb_typeof(image->'id') is distinct from 'string' or coalesce(image->>'id','') !~ '^[a-fA-F0-9]{8}-[a-fA-F0-9]{4}-[a-fA-F0-9]{4}-[a-fA-F0-9]{4}-[a-fA-F0-9]{12}$'
       or jsonb_typeof(image->'alt') is distinct from 'string' or char_length(btrim(image->>'alt'))>300 then raise exception using errcode='P0001',message='The cover image needs a valid identifier and description up to 300 characters.'; end if;
     if not exists(select 1 from foreverlink_private.catalog_media where id=(image->>'id')::uuid and product_id=product.id and status='ready') then raise exception using errcode='P0001',message='The cover changed. Refresh the current cover image.'; end if;
   end loop;
   if (select count(distinct (value->>'id')::uuid) from jsonb_array_elements(p_payload->'images'))<>item_count then raise exception using errcode='P0001',message='Choose the current cover image.'; end if;
   update foreverlink_private.catalog_media m set alt=btrim(i.value->>'alt'),position=i.ordinality-1 from jsonb_array_elements(p_payload->'images') with ordinality i where m.id=(i.value->>'id')::uuid and m.product_id=product.id;
 else
   if p_payload-array['product_id','upload_id','_released_snapshot_at']<>'{}'::jsonb
     or (p_action<>'admin.catalog.media.delete' and p_payload ? '_released_snapshot_at')
     or coalesce(p_payload->>'upload_id','') !~ '^[a-fA-F0-9]{8}-[a-fA-F0-9]{4}-[a-fA-F0-9]{4}-[a-fA-F0-9]{4}-[a-fA-F0-9]{12}$' then
     raise exception using errcode='P0001',message='Choose a cover image.';
   end if;
   select * into media from foreverlink_private.catalog_media where id=(p_payload->>'upload_id')::uuid and product_id=product.id for update;
   if not found then raise exception using errcode='P0001',message='Cover image not found.'; end if;
   thumbnail:=foreverlink_private.catalog_cover_upload(media)->'thumbnail';
   if p_action='admin.catalog.media.inspect' then
     if media.status not in ('pending','ready') or media.legacy_url is not null then raise exception using errcode='P0001',message='This upload is no longer available.'; end if;
     return foreverlink_private.catalog_cover_upload(media);
   elsif p_action='admin.catalog.media.complete' then
     if media.status not in ('pending','ready') or media.legacy_url is not null then raise exception using errcode='P0001',message='This upload is no longer available.'; end if;
     select s.metadata into metadata from storage.objects s where s.bucket_id=media.bucket and s.name=media.path;
     if metadata is null or coalesce(metadata->>'size','') !~ '^[0-9]{1,7}$' or (metadata->>'size')::bigint is distinct from media.size_bytes or metadata->>'mimetype' is distinct from media.content_type then raise exception using errcode='P0001',message='Upload the complete image with its selected size and type before completing it.'; end if;
     if thumbnail is not null then
       select s.metadata into metadata from storage.objects s where s.bucket_id=media.bucket and s.name=thumbnail->>'path';
       if metadata is null or coalesce(metadata->>'size','') !~ '^[0-9]{1,7}$' or (metadata->>'size')::bigint is distinct from media.thumbnail_size_bytes
         or metadata->>'mimetype' is distinct from 'image/webp' then
         raise exception using errcode='P0001',message='Upload the complete storefront thumbnail before publishing this cover.';
       end if;
     end if;
     if media.status='pending' then
       -- Publish only after verifying Storage. The previous cover remains visible
       -- throughout prepare/upload. Keep superseded files for existing releases.
       update foreverlink_private.catalog_media set status='deleting',retired_at=case when path is not null then clock_timestamp() end
         where product_id=product.id and status='ready' and id<>media.id;
       update foreverlink_private.catalog_media set status='ready',ready_at=now(),position=0,alt=product.image_alt where id=media.id;
     end if;
   elsif p_action='admin.catalog.media.delete' then
     release_snapshot:=(p_payload->>'_released_snapshot_at')::timestamptz;
     if release_snapshot is not null and (media.status not in ('deleting','deleted') or media.retired_at is null or release_snapshot<=media.retired_at) then
       raise exception using errcode='P0001',message='This cover is still needed by the live release.';
     end if;
     if media.status in ('pending','ready') then
       update foreverlink_private.catalog_media set status='deleting',
         retired_at=case when media.status='ready' and path is not null then clock_timestamp() end
       where id=media.id returning * into media;
     end if;
     perform foreverlink_private.sync_catalog_cover(product.id);
     insert into foreverlink_private.admin_activity(actor_id,action,target_id,details) values(p_actor,p_action,product.id,jsonb_build_object('upload_id',media.id));
     select * into product from foreverlink_private.products where id=product.id;
     if media.status='deleting' and media.retired_at is not null and release_snapshot is null then
       return jsonb_build_object('product',foreverlink_private.product_projection(product),'retained',true,'paths','[]'::jsonb);
     end if;
     paths:='[]'::jsonb;
     if media.status='deleting' and media.path is not null then
       paths:=jsonb_build_array(jsonb_build_object('bucket',media.bucket,'path',media.path));
       if thumbnail is not null then paths:=paths||jsonb_build_array(jsonb_build_object('bucket',media.bucket,'path',thumbnail->>'path')); end if;
     end if;
     return jsonb_build_object('product',foreverlink_private.product_projection(product),'paths',paths);
   elsif p_action='admin.catalog.media.deleted' then
     if media.status not in ('deleting','deleted') then raise exception using errcode='P0001',message='Hide the image before removing its stored file.'; end if;
     if media.path is not null and exists(select 1 from storage.objects where bucket_id=media.bucket and name in (media.path,thumbnail->>'path')) then raise exception using errcode='P0001',message='The stored image still exists. Retry deletion.'; end if;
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
