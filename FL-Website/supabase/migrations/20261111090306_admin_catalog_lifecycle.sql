-- Removing a catalogue listing must not delete purchased gifts or their history.
alter table foreverlink_private.products add column removed_at timestamptz;
alter table foreverlink_private.products add constraint products_removed_unpublished check(removed_at is null or not published);
comment on column foreverlink_private.products.removed_at is 'Administrator-removed catalogue listing. Order, personalization, media and template snapshots remain intact; slugs remain reserved.';

create function public.fl_catalog_lifecycle(p_action text,p_actor uuid default null,p_payload jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 product foreverlink_private.products%rowtype; result jsonb; amount bigint; v_version integer; template text; key text; value jsonb;
begin
 if jsonb_typeof(p_payload) is distinct from 'object' then raise exception using errcode='P0001',message='Invalid catalogue request.'; end if;
 if not exists(select 1 from foreverlink_private.admin_users a join auth.users u on u.id=a.user_id where a.user_id=p_actor and a.enabled and u.email is not null and u.email_confirmed_at is not null and not coalesce(u.is_anonymous,false)) then
   raise exception using errcode='P0001',message='Administrator access is required.';
 end if;
 if p_action='admin.catalog.create' then
   if p_payload-array['title','slug','template_key','template_version','price_minor','currency','published','hosting_months','position','tagline','head_description','sub_description','personalization_description','demo_url','feature_badges','search_keywords','categories','detail_steps','catalog_label']<>'{}'::jsonb then
     raise exception using errcode='P0001',message='Unexpected catalogue fields.';
   end if;
   foreach key in array array['title','slug','template_key'] loop
     if jsonb_typeof(p_payload->key) is distinct from 'string' or nullif(btrim(p_payload->>key),'') is null then raise exception using errcode='P0001',message='Enter a gift title, URL slug and supported template.'; end if;
   end loop;
   foreach key in array array['tagline','head_description','sub_description','personalization_description','demo_url','search_keywords'] loop
     if p_payload?key and jsonb_typeof(p_payload->key) is distinct from 'string' then raise exception using errcode='P0001',message='Gift descriptions and URLs must be text.'; end if;
   end loop;
   foreach key in array array['price_minor','hosting_months','template_version','position'] loop
     if p_payload?key and (jsonb_typeof(p_payload->key) is distinct from 'number' or (p_payload->>key) !~ '^[0-9]{1,10}$') then raise exception using errcode='P0001',message='Enter valid whole-number catalogue settings.'; end if;
   end loop;
   if p_payload?'published' and p_payload->'published'<>'false'::jsonb then raise exception using errcode='P0001',message='Create the gift as a draft before publishing it.'; end if;
   if p_payload?'currency' and p_payload->'currency'<>'"INR"'::jsonb then raise exception using errcode='P0001',message='Catalogue gifts use INR.'; end if;
   if p_payload?'categories' then
     if jsonb_typeof(p_payload->'categories') is distinct from 'array' then raise exception using errcode='P0001',message='Choose valid gift categories.'; end if;
     for value in select * from jsonb_array_elements(p_payload->'categories') loop
       if jsonb_typeof(value) is distinct from 'string' then raise exception using errcode='P0001',message='Choose valid gift categories.'; end if;
     end loop;
   end if;
   template:=p_payload->>'template_key'; v_version:=coalesce((p_payload->>'template_version')::integer,2); amount:=coalesce((p_payload->>'price_minor')::bigint,0);
   if template not in ('hold-me-close','promises-i-made','warm-of-kiss','melody-secret','valentine-edition') or v_version<>2 or not exists(
     select 1 from foreverlink_private.template_releases r join foreverlink_private.personalization_schemas s on s.template_key=r.template_key and s.version=r.schema_version
     where r.template_key=template and r.template_version=v_version and r.enabled and r.schema_version=2 and r.adapter_version=1
   ) then raise exception using errcode='P0001',message='Choose a supported, active gift template and version.'; end if;
   if amount not between 0 and 1000000000 or (p_payload?'hosting_months' and (p_payload->>'hosting_months')::integer not between 1 and 120) then raise exception using errcode='P0001',message='Enter a valid price and hosting period.'; end if;
   if exists(select 1 from foreverlink_private.products where slug=p_payload->>'slug') then raise exception using errcode='P0001',message='A gift already uses this URL slug. Choose another.'; end if;
   insert into foreverlink_private.products(id,title,slug,template_key,template_version,kind,price_minor,currency,hosting_months,published,position)
   values('gift_'||replace(gen_random_uuid()::text,'-',''),btrim(p_payload->>'title'),p_payload->>'slug',template,v_version,case when amount=0 then 'free' else 'paid' end,amount,'INR',case when amount>0 then coalesce((p_payload->>'hosting_months')::integer,6) end,false,coalesce((p_payload->>'position')::integer,(select coalesce(max(position),0)+1 from foreverlink_private.products)))
   returning * into product;
   -- Reuse the established metadata validation and gallery-backed projection.
   result:=public.fl_community('admin.catalog.update',p_actor,p_payload||jsonb_build_object('product_id',product.id,'published',false));
   insert into foreverlink_private.admin_activity(actor_id,action,target_id,details) values(p_actor,p_action,product.id,jsonb_build_object('slug',product.slug,'template_key',template,'template_version',v_version));
   return result;
 elsif p_action='admin.catalog.remove' then
   if p_payload-array['product_id']<>'{}'::jsonb or jsonb_typeof(p_payload->'product_id') is distinct from 'string' or coalesce(p_payload->>'product_id','') !~ '^[A-Za-z0-9_-]{1,80}$' then raise exception using errcode='P0001',message='Choose a valid gift.'; end if;
   select * into product from foreverlink_private.products where id=p_payload->>'product_id' for update;
   if not found then raise exception using errcode='P0001',message='Gift not found.'; end if;
   if product.removed_at is null then
     update foreverlink_private.products set published=false,removed_at=clock_timestamp(),updated_at=clock_timestamp() where id=product.id;
     insert into foreverlink_private.admin_activity(actor_id,action,target_id,details) values(p_actor,p_action,product.id,jsonb_build_object('title',product.title,'slug',product.slug));
   end if;
   return jsonb_build_object('removed',true,'product_id',product.id);
 end if;
 raise exception using errcode='P0001',message='Unknown catalogue action.';
exception
 when unique_violation then raise exception using errcode='P0001',message='A gift already uses this URL slug. Choose another.';
 when invalid_text_representation or numeric_value_out_of_range or invalid_parameter_value or null_value_not_allowed or check_violation or not_null_violation then raise exception using errcode='P0001',message='The submitted gift values do not meet the field requirements.';
end $$;
revoke all on function public.fl_catalog_lifecycle(text,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.fl_catalog_lifecycle(text,uuid,jsonb) to service_role;

-- Extend the established entry point and read/update paths without replacing
-- payment, fulfillment or capability behavior for already-created orders.
do $migration$
declare definition text; old_text text;
begin
 definition:=pg_get_functiondef('public.fl_production(text,uuid,jsonb)'::regprocedure);
 old_text:=$old$-- No payment provider or arbitrary external renderer bypass is exposed in this phase.$old$;
 if (length(definition)-length(replace(definition,old_text,'')))/length(old_text)<>1 then raise exception 'Expected one production administration gate.'; end if;
 definition:=replace(definition,old_text,$new$if p_action in ('admin.catalog.create','admin.catalog.remove') then return public.fl_catalog_lifecycle(p_action,p_actor,p_payload); end if;
 -- No payment provider or arbitrary external renderer bypass is exposed in this phase.$new$);
 old_text:=$old$where id=p_payload->>'product_id' and published for share$old$;
 if (length(definition)-length(replace(definition,old_text,'')))/length(old_text)<>1 then raise exception 'Expected one draft catalogue lookup.'; end if;
 definition:=replace(definition,old_text,$new$where id=p_payload->>'product_id' and published and removed_at is null for share$new$);
 execute definition;

 definition:=pg_get_functiondef('public.fl_community(text,uuid,jsonb)'::regprocedure);
 old_text:=$old$from foreverlink_private.products p where p.published$old$;
 if (length(definition)-length(replace(definition,old_text,'')))/length(old_text)<>1 then raise exception 'Expected one public catalogue listing.'; end if;
 definition:=replace(definition,old_text,$new$from foreverlink_private.products p where p.published and p.removed_at is null$new$);
 old_text:=$old$where id=p_payload->>'product_id' for update$old$;
 if (length(definition)-length(replace(definition,old_text,'')))/length(old_text)<>1 then raise exception 'Expected one catalogue update lookup.'; end if;
 definition:=replace(definition,old_text,$new$where id=p_payload->>'product_id' and removed_at is null for update$new$);
 execute definition;

 definition:=pg_get_functiondef('public.fl_backend(text,uuid,jsonb)'::regprocedure);
 old_text:=$old$jsonb_agg(foreverlink_private.product_projection(p) order by p.position) from foreverlink_private.products p)$old$;
 if (length(definition)-length(replace(definition,old_text,'')))/length(old_text)<>1 then raise exception 'Expected one administration catalogue listing.'; end if;
 definition:=replace(definition,old_text,$new$jsonb_agg(foreverlink_private.product_projection(p) order by p.position) from foreverlink_private.products p where p.removed_at is null)$new$);
 execute definition;

 definition:=pg_get_functiondef('public.fl_catalog_media(text,uuid,jsonb)'::regprocedure);
 old_text:=$old$where id=p_payload->>'product_id' for update$old$;
 if (length(definition)-length(replace(definition,old_text,'')))/length(old_text)<>1 then raise exception 'Expected one catalogue media lookup.'; end if;
 definition:=replace(definition,old_text,$new$where id=p_payload->>'product_id' and removed_at is null for update$new$);
 execute definition;
end;
$migration$;
