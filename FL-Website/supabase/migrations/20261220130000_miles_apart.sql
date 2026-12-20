-- No product or live host. Only the isolated seed enables this release locally.
insert into foreverlink_private.personalization_schemas(template_key,version,max_photos,max_videos,allowed_keys)
values ('miles-apart',2,5,0,array['recipient','sender','heading','days_until','days_together','photos','album',
  'captions','notes','attachment','final_message','promises','message','music']);

insert into foreverlink_private.template_releases(template_key,template_version,schema_version,adapter_version,origin,base_url,release_identity,enabled)
values ('miles-apart',2,2,1,'https://miles-apart.invalid','https://miles-apart.invalid/v2/','pending-publication',false);

-- Extend the existing gates without replacing the shared payment and access rules.
do $migration$
declare
  target regprocedure;
  definition text;
  patch record;
  gate text := $keys$'night-sky-love','our-evening'$keys$;
begin
  foreach target in array array[
    'public.fl_gift(text,uuid,jsonb)'::regprocedure,
    'foreverlink_private.release_order_before_delivery_flow(uuid,uuid,text)'::regprocedure,
    'foreverlink_private.hold_job_ready_before_delivery_flow(uuid)'::regprocedure,
    'public.fl_catalog_lifecycle(text,uuid,jsonb)'::regprocedure,
    'foreverlink_private.coupon_product(foreverlink_private.products)'::regprocedure,
    'public.fl_payment_before_coupons(text,uuid,jsonb)'::regprocedure
  ] loop
    definition := pg_get_functiondef(target);
    if length(definition)-length(replace(definition,gate,'')) <> length(gate) then
      raise exception 'Unexpected template gate in %', target;
    end if;
    execute replace(definition,gate,gate||',''miles-apart''');
  end loop;

  for patch in select * from (values
    ('public.fl_production_before_gift_delivery(text,uuid,jsonb)',
      $old$if o.template_key='our-evening' and v_type$old$,
      $new$if o.template_key='miles-apart' and v_type not in ('image/jpeg','image/png','image/webp','audio/mpeg','application/pdf') then
       raise exception using errcode='P0001',message='Choose a picture, PDF or MP3.';
     end if;
     if o.template_key='our-evening' and v_type$new$),
    ('public.fl_production_before_gift_delivery(text,uuid,jsonb)',
      $old$((pers.data->'photos') ? f.id::text$old$,
      $new$(pers.data->>'attachment'=f.id::text or (pers.data->'photos') ? f.id::text$new$),
    ('foreverlink_private.validate_personalization(uuid,jsonb,integer,boolean)',
      $old$'valentine-edition','night-sky-love','our-evening'$old$,
      $new$'valentine-edition','night-sky-love','our-evening','miles-apart'$new$),
    ('foreverlink_private.validate_personalization(uuid,jsonb,integer,boolean)',
      $old$if o.template_key='our-evening' then$old$,
      $new$if o.template_key='miles-apart' then
  foreach k in array array['recipient','sender','heading','days_until','days_together','message','final_message'] loop
    lim:=case k when 'message' then 3000 when 'final_message' then 240 else 32 end;
    if (p_data ? k and (jsonb_typeof(p_data->k)<>'string' or char_length(p_data->>k)>lim))
      or (p_final and coalesce(p_data->>k,'') !~ '[^[:space:]]')
      or (k in ('days_until','days_together') and coalesce(p_data->>k,'') not in ('','0') and p_data->>k !~ '^[1-9][0-9]{0,4}$') then
      raise exception using errcode='P0001',message='Check your names, heading, day counts, letter and attachment message.';
    end if;
  end loop;
  foreach k in array array['album','photos','captions','notes','promises'] loop
    if not p_final and not p_data ? k then continue; end if;
    if jsonb_typeof(p_data->k) is distinct from 'array' or jsonb_array_length(p_data->k)>5 then
      raise exception using errcode='P0001',message='Check your memories and five plans.';
    end if;
    lim:=case k when 'notes' then 140 when 'promises' then 100 when 'captions' then 32 else 36 end;
    for x in select value from jsonb_array_elements(p_data->k) loop
      if jsonb_typeof(x)<>'string' or char_length(x#>>'{}')>lim or (p_final and x#>>'{}' !~ '[^[:space:]]')
        or (k='album' and x#>>'{}' not in ('upload','date','car','last','goodbye')) then
        raise exception using errcode='P0001',message='Check the photo sequence, captions, back notes and plans.';
      end if;
    end loop;
  end loop;
  if p_final and (jsonb_array_length(p_data->'album') not between 3 and 5
    or jsonb_array_length(p_data->'photos')<>(select count(*) from jsonb_array_elements_text(p_data->'album') where value='upload')
    or jsonb_array_length(p_data->'album')<>jsonb_array_length(p_data->'captions')
    or jsonb_array_length(p_data->'album')<>jsonb_array_length(p_data->'notes')
    or jsonb_array_length(p_data->'promises')<>5) then
    raise exception using errcode='P0001',message='Use three to five complete memories and five plans.';
  end if;
  if p_data ? 'attachment' then
    if jsonb_typeof(p_data->'attachment')<>'string' or p_data->>'attachment' !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$' then
      raise exception using errcode='P0001',message='Use a private attachment.';
    end if;
    u:=(p_data->>'attachment')::uuid;
    if not exists(select 1 from foreverlink_private.uploads f where f.id=u and f.order_id=p_order and f.status='ready'
      and f.bucket='foreverlink-private' and f.content_type in ('image/jpeg','image/png','image/webp','application/pdf')) then
      raise exception using errcode='P0001',message='Choose a ready image or PDF from this order.';
    end if;
    ids:=array_append(ids,u);
  end if;
 end if;
 if o.template_key='our-evening' then$new$),
    ('foreverlink_private.validate_personalization(uuid,jsonb,integer,boolean)',
      $old$when o.template_key='our-evening' then 1$old$,
      $new$when o.template_key in ('our-evening','miles-apart') then 1$new$),
    ('foreverlink_private.validate_personalization(uuid,jsonb,integer,boolean)',
      $old$elsif p_final and expected_photos>0$old$,
      $new$elsif p_final and o.template_key<>'miles-apart' and expected_photos>0$new$),
    ('foreverlink_private.product_manifest(uuid,jsonb)',
      $old$select value::uuid, 100 + ord$old$,
      $new$select (p_data->>'attachment')::uuid, 90 where p_data ? 'attachment'
    union all
    select value::uuid, 100 + ord$new$),
    ('foreverlink_private.product_payload(text,jsonb)',
      $old$p_template = 'our-evening' and p_data ? 'music'$old$,
      $new$p_template in ('our-evening','miles-apart') and p_data ? 'music'$new$),
    ('foreverlink_private.delivery_card(foreverlink_private.orders)',
      $old$when o.template_key='our-evening'$old$,
      $new$when o.template_key='miles-apart' and o.template_version=2 and exists(
      select 1 from foreverlink_private.products p where p.id=o.product_id and p.slug='miles-apart'
        and p.template_key=o.template_key and p.template_version=o.template_version) then 'miles'
    when o.template_key='our-evening'$new$),
    ('foreverlink_private.admin_whatsapp_task(uuid,jsonb)',
      $old$'cosmic','vinyl','valentine','evening'$old$,
      $new$'cosmic','vinyl','valentine','evening','miles'$new$)
  ) as patches(signature,old_text,new_text)
  loop
    definition:=pg_get_functiondef(patch.signature::regprocedure);
    if length(definition)-length(replace(definition,patch.old_text,'')) <> length(patch.old_text) then
      raise exception 'Unexpected rule in %', patch.signature;
    end if;
    execute replace(definition,patch.old_text,patch.new_text);
  end loop;
end $migration$;
