-- Extend the proven Hold boundary; historic order/schema snapshots are retained.
insert into foreverlink_private.personalization_schemas(template_key,version,max_photos,max_videos,allowed_keys) values
 ('promises-i-made',2,5,0,array['recipient','promises','photos']),
 ('warm-of-kiss',2,5,0,array['photos']),
 ('melody-secret',2,0,0,array['recipient','message','instagram','music']),
 ('valentine-edition',2,5,0,array['recipient','sender','message','photos','first_meeting','first_date','proposal_date','promise','bucket_list','final_message']);
insert into foreverlink_private.template_releases(template_key,template_version,schema_version,adapter_version,origin,base_url,release_identity)
select k,2,2,1,'https://'||k||'.foreverlink.online','https://'||k||'.foreverlink.online/v2/','pending-publication'
from unnest(array['promises-i-made','warm-of-kiss','melody-secret','valentine-edition']) k;
update foreverlink_private.products set template_version=2 where template_key in ('promises-i-made','warm-of-kiss','melody-secret','valentine-edition');

alter function foreverlink_private.validate_personalization(uuid,jsonb,integer,boolean) rename to validate_personalization_before_products;
create function foreverlink_private.validate_personalization(p_order uuid,p_data jsonb,p_version integer,p_final boolean default false) returns void
language plpgsql set search_path='' as $$
declare o foreverlink_private.orders%rowtype; rule foreverlink_private.personalization_schemas%rowtype; k text; lim integer; required boolean; x jsonb; ids uuid[]:='{}'; u uuid; expected_photos integer;
begin
 select * into o from foreverlink_private.orders where id=p_order;
 if not found or p_version is distinct from o.template_version then raise exception using errcode='P0001',message='This template personalization version is not supported.'; end if;
 if p_version<>2 or o.template_key not in ('promises-i-made','warm-of-kiss','melody-secret','valentine-edition') then
  perform foreverlink_private.validate_personalization_before_products(p_order,p_data,p_version,p_final); return;
 end if;
 select * into rule from foreverlink_private.personalization_schemas where template_key=o.template_key and version=p_version;
 if not found or p_data is null or jsonb_typeof(p_data)<>'object' or octet_length(p_data::text)>60000 or (p_data-rule.allowed_keys)<>'{}'::jsonb then raise exception using errcode='P0001',message='Personalization has unsupported fields.'; end if;
 foreach k in array array['recipient','sender','message','instagram','promise','bucket_list','final_message'] loop
  if not k=any(rule.allowed_keys) then continue; end if;
  lim:=case when k='message' then 10000 when k='instagram' then 30 when k='bucket_list' then 2000 when k in ('promise','final_message') then 1000 else 120 end;
  required:=k not in ('instagram','final_message');
  if p_data ? k and (jsonb_typeof(p_data->k)<>'string' or char_length(p_data->>k)>lim) then raise exception using errcode='P0001',message='Personalization text is invalid or too long.'; end if;
  if p_final and required and nullif(btrim(p_data->>k),'') is null then raise exception using errcode='P0001',message='Complete the required personalization fields before submitting.'; end if;
 end loop;
 if nullif(p_data->>'instagram','') is not null and p_data->>'instagram' !~ '^[A-Za-z0-9._]{1,30}$' then raise exception using errcode='P0001',message='Enter a valid Instagram username.'; end if;
 if o.template_key='promises-i-made' then
  if p_data ? 'promises' then
   if jsonb_typeof(p_data->'promises')<>'array' or jsonb_array_length(p_data->'promises')>5 then raise exception using errcode='P0001',message='Use five separate promises.'; end if;
   for x in select value from jsonb_array_elements(p_data->'promises') loop
    if jsonb_typeof(x)<>'string' or char_length(x#>>'{}')>1000 or (p_final and nullif(btrim(x#>>'{}'),'') is null) then raise exception using errcode='P0001',message='Each promise must contain at most 1000 characters.'; end if;
   end loop;
  end if;
  if p_final and (jsonb_typeof(p_data->'promises') is distinct from 'array' or jsonb_array_length(p_data->'promises')<>5) then raise exception using errcode='P0001',message='Enter all five promises.'; end if;
 end if;
 if o.template_key='valentine-edition' then
  foreach k in array array['first_meeting','first_date','proposal_date'] loop
   if p_data ? k and (jsonb_typeof(p_data->k)<>'string' or (p_data->>k<>'' and (p_data->>k !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' or left(p_data->>k,4)='0000'))) then raise exception using errcode='P0001',message='Enter valid calendar dates as YYYY-MM-DD.'; end if;
   if nullif(p_data->>k,'') is not null then
    begin
     if to_char((p_data->>k)::date,'YYYY-MM-DD')<>p_data->>k then raise exception using errcode='P0001',message='Enter valid calendar dates.'; end if;
    exception when datetime_field_overflow or invalid_datetime_format then raise exception using errcode='P0001',message='Enter valid calendar dates.'; end;
   elsif p_final then raise exception using errcode='P0001',message='Complete all three relationship dates.'; end if;
  end loop;
 end if;
 expected_photos:=case when o.template_key='melody-secret' then 0 else 5 end;
 foreach k in array array['photos','music'] loop
  if not k=any(rule.allowed_keys) then continue; end if;
  lim:=case when k='photos' then expected_photos else 2 end;
  if p_data ? k then
   if jsonb_typeof(p_data->k)<>'array' or jsonb_array_length(p_data->k)>lim then raise exception using errcode='P0001',message='Use the supported ordered media slots.'; end if;
   for x in select value from jsonb_array_elements(p_data->k) loop
    if jsonb_typeof(x)<>'string' or x#>>'{}' !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$' then raise exception using errcode='P0001',message='Use uploaded file references.'; end if;
    u:=(x#>>'{}')::uuid;
    if u=any(ids) then raise exception using errcode='P0001',message='A media file cannot be repeated.'; end if;
    ids:=array_append(ids,u);
    if not exists(select 1 from foreverlink_private.uploads f where f.id=u and f.order_id=p_order and f.status='ready' and f.bucket='foreverlink-private' and f.content_type=any(case when k='photos' then array['image/jpeg','image/png','image/webp'] else array['audio/mpeg','audio/mp4'] end)) then raise exception using errcode='P0001',message='A media file is unavailable or belongs to another order.'; end if;
   end loop;
  end if;
 end loop;
 if p_final and expected_photos>0 and (jsonb_typeof(p_data->'photos') is distinct from 'array' or jsonb_array_length(p_data->'photos')<>expected_photos) then raise exception using errcode='P0001',message='Choose exactly five photos before submitting.'; end if;
end $$;

create function foreverlink_private.product_payload(p_template text,p_data jsonb) returns jsonb language sql immutable set search_path='' as $$
 select case when p_template='hold-me-close' then foreverlink_private.hold_payload(p_data) else
 (p_data-'photos'-'music') || case when p_data ? 'photos' then jsonb_build_object('photos',(select coalesce(jsonb_agg(jsonb_build_object('id',value) order by ord),'[]'::jsonb) from jsonb_array_elements_text(p_data->'photos') with ordinality x(value,ord))) else '{}'::jsonb end
 ||case when p_template='melody-secret' then jsonb_build_object('music',(select coalesce(jsonb_agg(jsonb_build_object('id',value) order by ord),'[]'::jsonb) from jsonb_array_elements_text(coalesce(p_data->'music','[]'::jsonb)) with ordinality x(value,ord))) else '{}'::jsonb end end;
$$;
create function foreverlink_private.product_manifest(p_order uuid,p_data jsonb) returns jsonb language sql stable set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('id',u.id,'bucket',u.bucket,'path',u.path,'content_type',u.content_type,'size_bytes',u.size_bytes) order by wanted.ord),'[]'::jsonb)
 from (select value::uuid id,ord from jsonb_array_elements_text(coalesce(p_data->'photos','[]'::jsonb)) with ordinality x(value,ord)
 union all select value::uuid,100+ord from jsonb_array_elements_text(case when jsonb_typeof(p_data->'music')='array' then p_data->'music' when jsonb_typeof(p_data->'music')='string' then jsonb_build_array(p_data->'music') else '[]'::jsonb end) with ordinality x(value,ord)) wanted
 join foreverlink_private.uploads u on u.id=wanted.id and u.order_id=p_order and u.status='ready';
$$;

-- Preserve the complete mature recipient/access logic; patch reviewed exact branches.
do $patch$
declare d text; old text; replacement text;
begin
 d:=pg_get_functiondef('public.fl_gift(text,uuid,jsonb)'::regprocedure);
 old:='o.template_key is distinct from ''hold-me-close''';
 if (length(d)-length(replace(d,old,'')))/length(old)<>1 then raise exception 'Unexpected gift template gate.'; end if;
 d:=replace(d,old,'o.template_key not in (''hold-me-close'',''promises-i-made'',''warm-of-kiss'',''melody-secret'',''valentine-edition'')');
 old:='foreverlink_private.hold_payload(p.data)';
 if (length(d)-length(replace(d,old,'')))/length(old)<>2 then raise exception 'Unexpected gift payload calls.'; end if;
 d:=replace(d,old,'foreverlink_private.product_payload(o.template_key,p.data)');
 old:='foreverlink_private.hold_manifest(o.id,p.data)';
 if (length(d)-length(replace(d,old,'')))/length(old)<>2 then raise exception 'Unexpected gift manifest calls.'; end if;
 d:=replace(d,old,'foreverlink_private.product_manifest(o.id,p.data)');
 d:=replace(d,'''hold-me-close/2''','o.template_key||''/2''');
 old:='if p_action=''jobs.prepare'' then return jsonb_build_object(''order_id'',j.order_id,''template_key'',''hold-me-close'',''template_version'',2); end if;';
 if position(old in d)=0 then raise exception 'Unexpected gift worker metadata.'; end if;
 d:=replace(d,old,'if p_action=''jobs.prepare'' then select * into o from foreverlink_private.orders where id=j.order_id; return jsonb_build_object(''order_id'',j.order_id,''template_key'',o.template_key,''template_version'',o.template_version); end if;');
 execute d;
 d:=pg_get_functiondef('foreverlink_private.release_order(uuid,uuid,text)'::regprocedure);
 old:='o.template_key<>''hold-me-close''';
 if position(old in d)=0 then raise exception 'Unexpected release template gate.'; end if;
 d:=replace(d,old,'o.template_key not in (''hold-me-close'',''promises-i-made'',''warm-of-kiss'',''melody-secret'',''valentine-edition'')');
 d:=replace(d,'foreverlink_private.hold_payload(pers.data)','foreverlink_private.product_payload(o.template_key,pers.data)');
 d:=replace(d,'foreverlink_private.hold_manifest(o.id,pers.data)','foreverlink_private.product_manifest(o.id,pers.data)');
 execute d;
 d:=pg_get_functiondef('foreverlink_private.hold_job_ready(uuid)'::regprocedure);
 d:=replace(d,'o.template_key=''hold-me-close''','o.template_key in (''hold-me-close'',''promises-i-made'',''warm-of-kiss'',''melody-secret'',''valentine-edition'')');
 execute d;
 d:=pg_get_functiondef('public.fl_production(text,uuid,jsonb)'::regprocedure);
 old:='if f.status in (''delete_pending'',''deleted'') then return jsonb_build_object(''deleted'',true); end if;';
 if position(old in d)=0 then raise exception 'Unexpected upload deletion gate.'; end if;
 replacement:='if pers.schema_version=2 and ((pers.data->''photos'') ? f.id::text or pers.data->>''music''=f.id::text or (jsonb_typeof(pers.data->''music'')=''array'' and (pers.data->''music'') ? f.id::text)) then raise exception using errcode=''P0001'',message=''Remove this file from its media slot before deleting it.''; end if; '||old;
 d:=replace(d,old,replacement);
 execute d;
end $patch$;
revoke all on function foreverlink_private.validate_personalization_before_products(uuid,jsonb,integer,boolean),foreverlink_private.validate_personalization(uuid,jsonb,integer,boolean),foreverlink_private.product_payload(text,jsonb),foreverlink_private.product_manifest(uuid,jsonb) from public,anon,authenticated,service_role;
