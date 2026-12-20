-- Optional single soundtrack. Preserve the original v2 payload when no song is chosen.
update foreverlink_private.personalization_schemas
set allowed_keys = array_append(allowed_keys, 'music')
where template_key = 'our-evening' and version = 2;

-- Keep the shared private upload checks, media manifest and order ownership rules.
do $migration$
declare
  patch record;
  definition text;
begin
  for patch in select * from (values
    ('public.fl_production_before_gift_delivery(text,uuid,jsonb)',
     $old$if o.template_key in ('night-sky-love','our-evening') and v_type not in$old$,
     $new$if o.template_key='our-evening' and v_type not in ('image/jpeg','image/png','image/webp','audio/mpeg') then
       raise exception using errcode='P0001',message='Choose a JPG, PNG or WebP photo or an MP3 song.';
     end if;
     if o.template_key='night-sky-love' and v_type not in$new$),
    ('foreverlink_private.validate_personalization(uuid,jsonb,integer,boolean)',
     $old$lim:=case when k='photos' then expected_photos else 2 end;$old$,
     $new$lim:=case when k='photos' then expected_photos when o.template_key='our-evening' then 1 else 2 end;$new$),
    ('foreverlink_private.product_payload(text,jsonb)',
     $old$case when p_template = 'melody-secret' then jsonb_build_object('music',$old$,
     $new$case when p_template = 'melody-secret' or (p_template = 'our-evening' and p_data ? 'music') then jsonb_build_object('music',$new$)
  ) as patches(signature,old_text,new_text)
  loop
    definition := pg_get_functiondef(patch.signature::regprocedure);
    if length(definition)-length(replace(definition,patch.old_text,'')) <> length(patch.old_text) then
      raise exception 'Unexpected soundtrack rule in %', patch.signature;
    end if;
    execute replace(definition,patch.old_text,patch.new_text);
  end loop;
end $migration$;
