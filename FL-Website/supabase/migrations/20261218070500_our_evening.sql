-- Schema only. The release stays disabled until a verified host and build are
-- explicitly registered. Only local-gifts/seed.sql creates a test product.
insert into foreverlink_private.personalization_schemas(template_key,version,max_photos,max_videos,allowed_keys)
values ('our-evening',2,3,0,array['recipient','sender','messages','times','photos','captions','notes','message','promises','final_message']);

insert into foreverlink_private.template_releases(template_key,template_version,schema_version,adapter_version,origin,base_url,release_identity,enabled)
values ('our-evening',2,2,1,'https://our-evening.invalid','https://our-evening.invalid/v2/','pending-publication',false);

-- Extend only the existing v2 gates. Abort on drift instead of replacing a
-- function with a stale copy that could lose newer payment or access checks.
do $migration$
declare
  target regprocedure;
  definition text;
  patch record;
  gate text := $keys$'hold-me-close','promises-i-made','warm-of-kiss','melody-secret','valentine-edition','night-sky-love'$keys$;
begin
  foreach target in array array[
    'public.fl_gift(text,uuid,jsonb)'::regprocedure,
    'foreverlink_private.release_order_before_delivery_flow(uuid,uuid,text)'::regprocedure,
    'foreverlink_private.hold_job_ready_before_delivery_flow(uuid)'::regprocedure,
    'public.fl_catalog_lifecycle(text,uuid,jsonb)'::regprocedure,
    'foreverlink_private.coupon_product(foreverlink_private.products)'::regprocedure
  ] loop
    definition := pg_get_functiondef(target);
    if (length(definition)-length(replace(definition,gate,''))) <> length(gate) then
      raise exception 'Unexpected template gate in %', target;
    end if;
    execute replace(definition,gate,gate||',''our-evening''');
  end loop;

  for patch in select * from (values
    ('public.fl_payment_before_coupons(text,uuid,jsonb)',
     $old$'warm-of-kiss','night-sky-love'$old$,
     $new$'warm-of-kiss','night-sky-love','our-evening'$new$),
    ('public.fl_production_before_gift_delivery(text,uuid,jsonb)',
     $old$if o.template_key='night-sky-love' and v_type not in$old$,
     $new$if o.template_key in ('night-sky-love','our-evening') and v_type not in$new$),
    ('foreverlink_private.validate_personalization(uuid,jsonb,integer,boolean)',
     $old$'valentine-edition','night-sky-love'$old$,
     $new$'valentine-edition','night-sky-love','our-evening'$new$),
    ('foreverlink_private.validate_personalization(uuid,jsonb,integer,boolean)',
     $old$expected_photos:=case when o.template_key='melody-secret' then 0 when o.template_key='night-sky-love' then rule.max_photos else 5 end;$old$,
     $new$if o.template_key='our-evening' then
  foreach k in array array['recipient','sender','message','final_message'] loop
    lim:=case k when 'message' then 3000 when 'final_message' then 160 else 32 end;
    if (p_data ? k and (jsonb_typeof(p_data->k) is distinct from 'string' or char_length(p_data->>k)>lim))
       or (p_final and coalesce(p_data->>k,'') !~ '[^[:space:]]') then
      raise exception using errcode='P0001',message='Complete the names, letter and closing line within their limits.';
    end if;
  end loop;
  foreach k in array array['messages','times','captions','notes','promises'] loop

    lim:=case k when 'messages' then 100 when 'times' then 5 when 'captions' then 32 when 'notes' then 240 else 140 end;
    if not p_final and not p_data ? k then continue; end if;
    if jsonb_typeof(p_data->k) is distinct from 'array' then
      raise exception using errcode='P0001',message='Complete each section of Our evening.';
    end if;
    if jsonb_array_length(p_data->k) > (case when k in ('messages','times') then 5 else 3 end)
       or (p_final and jsonb_array_length(p_data->k) <> (case when k in ('messages','times') then 5 else 3 end)) then
      raise exception using errcode='P0001',message='Check the number of messages, times, captions, notes and promises.';
    end if;
    for x in select value from jsonb_array_elements(p_data->k) loop
      if jsonb_typeof(x) is distinct from 'string' or char_length(x#>>'{}')>lim
        or (p_final and x#>>'{}' !~ '[^[:space:]]')
        or (k='times' and x#>>'{}'<>'' and x#>>'{}' !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$') then
        raise exception using errcode='P0001',message='Check your message times and text lengths.';
      end if;
    end loop;
  end loop;
  if p_final and (jsonb_typeof(p_data->'photos') is distinct from 'array' or jsonb_array_length(p_data->'photos')<>3) then
    raise exception using errcode='P0001',message='Add all three of your own photos.';
  end if;
 end if;
 -- Shared media validation below checks distinct references, order ownership,
 -- upload status, private bucket and MIME type before a draft can be locked.
 expected_photos:=case when o.template_key='melody-secret' then 0 when o.template_key in ('night-sky-love','our-evening') then rule.max_photos else 5 end;$new$)
  ) as patches(signature,old_text,new_text)
  loop
    definition:=pg_get_functiondef(patch.signature::regprocedure);
    if length(definition)-length(replace(definition,patch.old_text,'')) <> length(patch.old_text) then
      raise exception 'Unexpected template gate in %', patch.signature;
    end if;
    execute replace(definition,patch.old_text,patch.new_text);
  end loop;
end $migration$;
