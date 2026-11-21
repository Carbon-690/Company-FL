-- Register the schema without publishing a product or enabling its release.
insert into foreverlink_private.personalization_schemas(template_key,version,max_photos,max_videos,allowed_keys)
values('night-sky-love',2,8,0,array['recipient','story','photos','dates']);
insert into foreverlink_private.template_releases(template_key,template_version,schema_version,adapter_version,origin,base_url,release_identity)
values('night-sky-love',2,2,1,'https://constellation-love.pages.dev','https://constellation-love.pages.dev/v2/','pending-publication');

-- Extend the existing validation, payment and gift lifecycle gates. Keep the
-- private media ownership/type checks and date-independent payload ordering.
do $migration$
declare
  patch record;
  definition text;
  target regprocedure;
  existing_templates text := '''hold-me-close'',''promises-i-made'',''warm-of-kiss'',''melody-secret'',''valentine-edition''';
begin
  foreach target in array array[
    'public.fl_gift(text,uuid,jsonb)'::regprocedure,
    coalesce(to_regprocedure('foreverlink_private.release_order_before_delivery_flow(uuid,uuid,text)'),
      'foreverlink_private.release_order(uuid,uuid,text)'::regprocedure),
    coalesce(to_regprocedure('foreverlink_private.hold_job_ready_before_delivery_flow(uuid)'),
      'foreverlink_private.hold_job_ready(uuid)'::regprocedure),
    'public.fl_catalog_lifecycle(text,uuid,jsonb)'::regprocedure
  ] loop
    definition := pg_get_functiondef(target);
    if (length(definition)-length(replace(definition,existing_templates,'')))/length(existing_templates) <> 1 then
      raise exception 'Unexpected template gate in %', target;
    end if;
    execute replace(definition,existing_templates, existing_templates||',''night-sky-love''');
  end loop;

  for patch in select * from (values
    ('public.fl_payment(text,uuid,jsonb)',
     $old$'melody-secret','valentine-edition','hold-me-close','promises-i-made','warm-of-kiss'$old$,
     $new$'melody-secret','valentine-edition','hold-me-close','promises-i-made','warm-of-kiss','night-sky-love'$new$),
    ('foreverlink_private.validate_personalization(uuid,jsonb,integer,boolean)',
     $old$'promises-i-made','warm-of-kiss','melody-secret','valentine-edition'$old$,
     $new$'promises-i-made','warm-of-kiss','melody-secret','valentine-edition','night-sky-love'$new$),
    ('foreverlink_private.validate_personalization(uuid,jsonb,integer,boolean)',
     $old$ expected_photos:=case when o.template_key='melody-secret' then 0 else 5 end;$old$,
     $new$ if o.template_key='night-sky-love' then
  if (p_data ? 'story' and (jsonb_typeof(p_data->'story') is distinct from 'string' or char_length(p_data->>'story')>4000))
     or (p_final and (coalesce(p_data->>'story','') !~ '[^[:space:]]' or coalesce(p_data->>'recipient','') !~ '[^[:space:]]')) then
   raise exception using errcode='P0001',message='Add a recipient and write your story in up to 4,000 characters.';
  end if;
  if p_data ? 'dates' then
   if jsonb_typeof(p_data->'dates') is distinct from 'array' or jsonb_array_length(p_data->'dates')>12 then
    raise exception using errcode='P0001',message='Enter up to twelve special dates.';
   end if;
   for x in select value from jsonb_array_elements(p_data->'dates') loop
    if jsonb_typeof(x) is distinct from 'string' or x#>>'{}' !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' or left(x#>>'{}',4)='0000' then
     raise exception using errcode='P0001',message='Enter valid calendar dates as YYYY-MM-DD.';
    end if;
    begin
     if to_char((x#>>'{}')::date,'YYYY-MM-DD')<>x#>>'{}' then
      raise exception using errcode='P0001',message='Enter valid calendar dates.';
     end if;
    exception when datetime_field_overflow or invalid_datetime_format then
     raise exception using errcode='P0001',message='Enter valid calendar dates.';
    end;
   end loop;
  end if;
 end if;
 expected_photos:=case when o.template_key='melody-secret' then 0 when o.template_key='night-sky-love' then rule.max_photos else 5 end;$new$),
    ('foreverlink_private.validate_personalization(uuid,jsonb,integer,boolean)',
     $old$ if p_final and expected_photos>0 and (jsonb_typeof(p_data->'photos') is distinct from 'array' or jsonb_array_length(p_data->'photos')<>expected_photos) then raise exception using errcode='P0001',message='Choose exactly five photos before submitting.'; end if;$old$,
     $new$ if p_final and o.template_key='night-sky-love' then
  if jsonb_typeof(p_data->'photos') is distinct from 'array' or jsonb_array_length(p_data->'photos')=0 then
   raise exception using errcode='P0001',message='Choose one to eight memory photos before submitting.';
  end if;
 elsif p_final and expected_photos>0 and (jsonb_typeof(p_data->'photos') is distinct from 'array' or jsonb_array_length(p_data->'photos')<>expected_photos) then
  raise exception using errcode='P0001',message='Choose exactly five photos before submitting.';
 end if;$new$),
    ('public.fl_production_before_gift_delivery(text,uuid,jsonb)',
     $old$elsif p_action='orders.pin.update' then$old$,
     $new$elsif p_action='orders.pin.update' then
     if o.template_key='night-sky-love' then
       raise exception using errcode='P0001',message='This gift does not support a buyer-configured PIN.';
     end if;$new$),
    ('public.fl_production_before_gift_delivery(text,uuid,jsonb)',
     $old$if p_action='personalizations.update' then$old$,
     $new$if p_action='personalizations.update' then
     if o.template_key='night-sky-love' and p_payload ? '_pin_hash' then
       raise exception using errcode='P0001',message='This gift does not support a buyer-configured PIN.';
     end if;$new$),
    ('public.fl_production_before_gift_delivery(text,uuid,jsonb)',
     $old$v_type:=p_payload->>'content_type'; v_size:=(p_payload->>'size_bytes')::bigint;$old$,
     $new$v_type:=p_payload->>'content_type'; v_size:=(p_payload->>'size_bytes')::bigint;
     if o.template_key='night-sky-love' and v_type not in ('image/jpeg','image/png','image/webp') then
       raise exception using errcode='P0001',message='Choose a JPG, PNG or WebP memory photo.';
     end if;$new$)
  ) as patches(signature,old_text,new_text)
  loop
    definition := pg_get_functiondef(patch.signature::regprocedure);
    if (length(definition)-length(replace(definition,patch.old_text,'')))/length(patch.old_text) <> 1 then
      raise exception 'Unexpected NightSkyLove migration fragment in %', patch.signature;
    end if;
    execute replace(definition,patch.old_text,patch.new_text);
  end loop;
end $migration$;
