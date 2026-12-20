-- New renderer contracts. No public products or active releases.
insert into foreverlink_private.personalization_schemas(template_key,version,max_photos,max_videos,allowed_keys)
values
 ('missing-you-oclock',2,0,0,array['recipient','sender','music']),
 ('make-some-wishes',2,5,0,array['recipient','sender','photos','captions','message']),
 ('birthday-book',2,8,0,array['recipient','sender','photos','captions','opening_note','notes','message','music']);

insert into foreverlink_private.template_releases(template_key,template_version,schema_version,adapter_version,origin,base_url,release_identity,enabled)
select k,2,2,1,'https://'||k||'.invalid','https://'||k||'.invalid/v2/','pending-publication',false
from unnest(array['missing-you-oclock','make-some-wishes','birthday-book']) as gift(k);

-- Extend the existing gates without replacing the shared payment and access rules.
do $migration$
declare
  target regprocedure;
  definition text;
  patch record;
  gate text := $keys$'our-evening','miles-apart'$keys$;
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
    execute replace(definition,gate,gate||',''missing-you-oclock'',''make-some-wishes'',''birthday-book''');
  end loop;

  for patch in select * from (values
    ('public.fl_production_before_gift_delivery(text,uuid,jsonb)',
      $old$if o.template_key='our-evening' and v_type$old$,
      $new$if (o.template_key='missing-you-oclock' and v_type<>'audio/mpeg')
       or (o.template_key='make-some-wishes' and v_type not in ('image/jpeg','image/png','image/webp')) then
       raise exception using errcode='P0001',message='Choose a supported file for this gift.';
     end if;
     if o.template_key in ('our-evening','birthday-book') and v_type$new$),
    ('foreverlink_private.validate_personalization(uuid,jsonb,integer,boolean)',
      $old$'night-sky-love','our-evening','miles-apart'$old$,
      $new$'night-sky-love','our-evening','miles-apart','missing-you-oclock','make-some-wishes','birthday-book'$new$),
    ('foreverlink_private.validate_personalization(uuid,jsonb,integer,boolean)',
      $old$if o.template_key='miles-apart' then$old$,
      $new$if o.template_key in ('missing-you-oclock','make-some-wishes','birthday-book') then
  foreach k in array array['recipient','sender','opening_note','message'] loop
    if not k=any(rule.allowed_keys) then continue; end if;
    lim:=case k when 'message' then 3000 when 'opening_note' then 240 else 32 end;
    if (p_data ? k and (jsonb_typeof(p_data->k)<>'string' or char_length(p_data->>k)>lim))
       or (p_final and coalesce(p_data->>k,'') !~ '[^[:space:]]') then
      raise exception using errcode='P0001',message='Check the names and letters.';
    end if;
  end loop;
  if o.template_key<>'missing-you-oclock' then
    if p_final and (jsonb_typeof(p_data->'photos') is distinct from 'array'
      or (o.template_key='make-some-wishes' and jsonb_array_length(p_data->'photos') not between 3 and 5)
      or (o.template_key='birthday-book' and jsonb_array_length(p_data->'photos')<>8)) then
      raise exception using errcode='P0001',message='Check the number of photos for your gift.';
    end if;
    foreach k in array array['captions','notes'] loop
      if not k=any(rule.allowed_keys) or (not p_final and not p_data ? k) then continue; end if;
      lim:=case when o.template_key='birthday-book' then 6 else 5 end;
      if jsonb_typeof(p_data->k) is distinct from 'array' or jsonb_array_length(p_data->k)>lim
        or (p_final and jsonb_array_length(p_data->k)<>case when o.template_key='birthday-book' then 6 else jsonb_array_length(p_data->'photos') end) then
        raise exception using errcode='P0001',message='Check your captions and envelope count.';
      end if;
      for x in select value from jsonb_array_elements(p_data->k) loop
        if jsonb_typeof(x)<>'string' or char_length(x#>>'{}')>(case when k='notes' then 120 else 40 end)
          or (p_final and o.template_key='birthday-book' and x#>>'{}' !~ '[^[:space:]]') then
          raise exception using errcode='P0001',message='Check your captions and notes.';
        end if;
      end loop;
    end loop;
  end if;
 end if;
 if o.template_key='miles-apart' then$new$),
    ('foreverlink_private.validate_personalization(uuid,jsonb,integer,boolean)',
      $old$when o.template_key in ('night-sky-love','our-evening') then rule.max_photos$old$,
      $new$when o.template_key in ('night-sky-love','our-evening','birthday-book','missing-you-oclock') then rule.max_photos$new$),
    ('foreverlink_private.validate_personalization(uuid,jsonb,integer,boolean)',
      $old$when o.template_key in ('our-evening','miles-apart') then 1$old$,
      $new$when o.template_key in ('our-evening','miles-apart','missing-you-oclock','birthday-book') then 1$new$),
    ('foreverlink_private.validate_personalization(uuid,jsonb,integer,boolean)',
      $old$else array['audio/mpeg','audio/mp4'] end$old$,
      $new$when o.template_key in ('missing-you-oclock','birthday-book') then array['audio/mpeg'] else array['audio/mpeg','audio/mp4'] end$new$),
    ('foreverlink_private.validate_personalization(uuid,jsonb,integer,boolean)',
      $old$elsif p_final and o.template_key<>'miles-apart' and expected_photos>0$old$,
      $new$elsif p_final and o.template_key not in ('miles-apart','make-some-wishes') and expected_photos>0$new$),
    ('foreverlink_private.product_payload(text,jsonb)',
      $old$p_template in ('our-evening','miles-apart') and p_data ? 'music'$old$,
      $new$p_template in ('our-evening','miles-apart','missing-you-oclock','birthday-book') and p_data ? 'music'$new$),
    ('foreverlink_private.delivery_card(foreverlink_private.orders)',
      $old$when o.template_key='miles-apart'$old$,
      $new$when o.template_key in ('missing-you-oclock','make-some-wishes','birthday-book') and o.template_version=2 and exists(
      select 1 from foreverlink_private.products p where p.id=o.product_id and p.slug=o.template_key
        and p.template_key=o.template_key and p.template_version=o.template_version)
      then case o.template_key when 'missing-you-oclock' then 'clock' when 'make-some-wishes' then 'wishes' else 'book' end
    when o.template_key='miles-apart'$new$),
    ('foreverlink_private.admin_whatsapp_task(uuid,jsonb)',
      $old$'cosmic','vinyl','valentine','evening','miles'$old$,
      $new$'cosmic','vinyl','valentine','evening','miles','clock','wishes','book'$new$)
  ) as patches(signature,old_text,new_text)
  loop
    definition:=pg_get_functiondef(patch.signature::regprocedure);
    if length(definition)-length(replace(definition,patch.old_text,'')) <> length(patch.old_text) then
      raise exception 'Unexpected rule in %', patch.signature;
    end if;
    execute replace(definition,patch.old_text,patch.new_text);
  end loop;
end $migration$;
