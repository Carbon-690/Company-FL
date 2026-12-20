-- Register disabled v2 contracts only. The isolated development seed enables local fixtures.
insert into foreverlink_private.personalization_schemas(template_key,version,max_photos,max_videos,allowed_keys)
values
 ('all-our-sundays',2,12,0,array['recipient', 'sender', 'message', 'photos', 'captions', 'dates', 'ending', 'sign', 'invite_title', 'invite_when', 'invite_where', 'invite_note', 'music']),
 ('for-those-days',2,0,0,array['recipient', 'sender', 'message', 'intro', 'sign', 'occasions', 'letters', 'postscripts', 'dates']),
 ('the-rose-i-kept',2,4,0,array['recipient', 'sender', 'message', 'date', 'opening', 'beginning', 'photos', 'titles', 'captions', 'reasons', 'closing', 'invitation', 'inscription']),
 ('im-sorry-for-her',2,0,0,array['recipient', 'sender', 'message', 'apology', 'promise', 'responses', 'notes', 'answers', 'music']),
 ('im-sorry-for-him',2,0,0,array['recipient', 'sender', 'message', 'apology', 'promise', 'responses', 'notes', 'answers', 'music']);

insert into foreverlink_private.template_releases(template_key,template_version,schema_version,adapter_version,origin,base_url,release_identity,enabled)
select k,2,2,1,'https://'||k||'.invalid','https://'||k||'.invalid/v2/','pending-publication',false
from unnest(array['all-our-sundays','for-those-days','the-rose-i-kept','im-sorry-for-her','im-sorry-for-him']) as gift(k);

-- Drafts may be incomplete. Preserve blank array entries so a note stays with its letter or photo.
create function foreverlink_private.validate_keepsake_fields(gift text, d jsonb, final boolean)
returns void language plpgsql immutable set search_path='' as $$
declare
  album boolean := gift='all-our-sundays';
  letters boolean := gift='for-those-days';
  rose boolean := gift='the-rose-i-kept';
  apology boolean := gift in ('im-sorry-for-her','im-sorry-for-him');
  names integer := case when apology then 32 else 24 end;
  n integer := 0;
  rule record;
  item jsonb;
  line text;
begin
  for rule in select * from (values
    ('recipient',names,true), ('sender',names,true),
    ('message',case when album then 130 when letters then 1600 when rose then 3000 else 1200 end,true),
    ('sign',case when album then 25 else 40 end,false),
    ('ending',50,album), ('invite_title',24,album), ('invite_when',34,false), ('invite_where',38,false), ('invite_note',42,false),
    ('intro',200,letters), ('date',35,false), ('opening',52,rose), ('beginning',560,rose),
    ('closing',75,rose), ('invitation',320,rose), ('inscription',52,rose), ('apology',320,apology), ('promise',320,apology)
  ) fields(field,lim,needed) loop
    if (d ? rule.field and (jsonb_typeof(d->rule.field)<>'string' or char_length(d->>rule.field)>rule.lim))
      or (final and rule.needed and coalesce(d->>rule.field,'') !~ '[^[:space:]]') then
      raise exception using errcode='P0001',message='Check the writing and required fields for this gift.';
    end if;
  end loop;
  if album or rose then
    if d ? 'photos' and jsonb_typeof(d->'photos')<>'array' then
      raise exception using errcode='P0001',message='Check your photos.';
    end if;
    n:=coalesce(jsonb_array_length(d->'photos'),0);
    if final and n=0 then raise exception using errcode='P0001',message='Add at least one photo.'; end if;
  end if;
  for rule in select * from (values
    ('dates',case when album then 4 else 5 end,case when album then 32 else 10 end,album or letters,true),
    ('captions',n,case when album then 55 else 250 end,album or rose,album),
    ('titles',n,35,rose,false), ('reasons',5,195,rose,false),
    ('occasions',5,46,letters,false), ('letters',5,2400,letters,false), ('postscripts',5,130,letters,true),
    ('responses',5,110,apology,true), ('notes',5,320,apology,true), ('answers',6,220,apology,true)
  ) fields(field,slots,lim,applies,blank) loop
    if not rule.applies or ((not final or apology) and not d ? rule.field) then continue; end if;
    if jsonb_typeof(d->rule.field) is distinct from 'array'
      or jsonb_array_length(d->rule.field)>rule.slots
      or (final and jsonb_array_length(d->rule.field)<>rule.slots) then
      raise exception using errcode='P0001',message='Check the number of letters, memories or notes.';
    end if;
    for item in select value from jsonb_array_elements(d->rule.field) loop
      line:=item#>>'{}';
      if jsonb_typeof(item)<>'string' or char_length(line)>rule.lim or (final and not rule.blank and line !~ '[^[:space:]]') then
        raise exception using errcode='P0001',message='Check the text for each letter, memory or note.';
      end if;
      if letters and rule.field='dates' and line<>'' then
        begin
          if line !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' or to_char(line::date,'YYYY-MM-DD')<>line then
            raise exception using errcode='P0001',message='Check the opening date.';
          end if;
        exception when datetime_field_overflow or invalid_datetime_format then
          raise exception using errcode='P0001',message='Check the opening date.';
        end;
      end if;
    end loop;
  end loop;
end $$;
revoke all on function foreverlink_private.validate_keepsake_fields(text,jsonb,boolean) from public, anon, authenticated;

-- Extend the existing gates without replacing the shared payment and access rules.
do $migration$
declare
  target regprocedure;
  definition text;
  patch record;
  gate text := $keys$'missing-you-oclock','make-some-wishes','birthday-book'$keys$;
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
    execute replace(definition,gate,gate||$new$,'all-our-sundays','for-those-days','the-rose-i-kept','im-sorry-for-her','im-sorry-for-him'$new$);
  end loop;

  for patch in select * from (values
    ('public.fl_production_before_gift_delivery(text,uuid,jsonb)',
      $old$if (o.template_key='missing-you-oclock' and v_type$old$,
      $new$if (o.template_key in ('im-sorry-for-her','im-sorry-for-him') and v_type<>'audio/mpeg')
       or (o.template_key='the-rose-i-kept' and v_type not in ('image/jpeg','image/png','image/webp'))
       or (o.template_key='all-our-sundays' and v_type not in ('image/jpeg','image/png','image/webp','audio/mpeg')) or o.template_key='for-those-days' then
       raise exception using errcode='P0001',message='Choose a supported file for this gift.';
     end if;
     if (o.template_key='missing-you-oclock' and v_type$new$),
    ('foreverlink_private.validate_personalization(uuid,jsonb,integer,boolean)',
      $old$'miles-apart','missing-you-oclock','make-some-wishes','birthday-book','birthday-airmail','birthday-picnic','a-year-together','girlfriend-board-exam','boyfriend-board-exam'$old$,
      $new$'miles-apart','missing-you-oclock','make-some-wishes','birthday-book','birthday-airmail','birthday-picnic','a-year-together','girlfriend-board-exam','boyfriend-board-exam','all-our-sundays','for-those-days','the-rose-i-kept','im-sorry-for-her','im-sorry-for-him'$new$),
    ('foreverlink_private.validate_personalization(uuid,jsonb,integer,boolean)',
      $old$if o.template_key='miles-apart' then$old$,
      $new$if o.template_key in ('all-our-sundays','for-those-days','the-rose-i-kept','im-sorry-for-her','im-sorry-for-him') then
   perform foreverlink_private.validate_keepsake_fields(o.template_key,p_data,p_final);
 end if;
 if o.template_key='miles-apart' then$new$),
    ('foreverlink_private.validate_personalization(uuid,jsonb,integer,boolean)',
      $old$'birthday-book','missing-you-oclock','birthday-airmail','birthday-picnic','a-year-together','girlfriend-board-exam','boyfriend-board-exam') then rule.max_photos$old$,
      $new$'birthday-book','missing-you-oclock','birthday-airmail','birthday-picnic','a-year-together','girlfriend-board-exam','boyfriend-board-exam','all-our-sundays','for-those-days','the-rose-i-kept','im-sorry-for-her','im-sorry-for-him') then rule.max_photos$new$),
    ('foreverlink_private.validate_personalization(uuid,jsonb,integer,boolean)',
      $old$'missing-you-oclock','birthday-book','birthday-picnic','a-year-together','girlfriend-board-exam','boyfriend-board-exam') then 1$old$,
      $new$'missing-you-oclock','birthday-book','birthday-picnic','a-year-together','girlfriend-board-exam','boyfriend-board-exam','all-our-sundays','im-sorry-for-her','im-sorry-for-him') then 1$new$),
    ('foreverlink_private.validate_personalization(uuid,jsonb,integer,boolean)',
      $old$'missing-you-oclock','birthday-book','birthday-picnic','a-year-together','girlfriend-board-exam','boyfriend-board-exam') then array['audio/mpeg']$old$,
      $new$'missing-you-oclock','birthday-book','birthday-picnic','a-year-together','girlfriend-board-exam','boyfriend-board-exam','all-our-sundays','im-sorry-for-her','im-sorry-for-him') then array['audio/mpeg']$new$),
    ('foreverlink_private.validate_personalization(uuid,jsonb,integer,boolean)',
      $old$'miles-apart','make-some-wishes','birthday-airmail','birthday-picnic','a-year-together','girlfriend-board-exam','boyfriend-board-exam') and expected_photos$old$,
      $new$'miles-apart','make-some-wishes','birthday-airmail','birthday-picnic','a-year-together','girlfriend-board-exam','boyfriend-board-exam','all-our-sundays','for-those-days','the-rose-i-kept','im-sorry-for-her','im-sorry-for-him') and expected_photos$new$),
    ('foreverlink_private.product_payload(text,jsonb)',
      $old$'missing-you-oclock','birthday-book','birthday-picnic','a-year-together','girlfriend-board-exam','boyfriend-board-exam') and p_data ? 'music'$old$,
      $new$'missing-you-oclock','birthday-book','birthday-picnic','a-year-together','girlfriend-board-exam','boyfriend-board-exam','all-our-sundays','im-sorry-for-her','im-sorry-for-him') and p_data ? 'music'$new$),
    ('foreverlink_private.delivery_card(foreverlink_private.orders)',
      $old$when o.template_key='miles-apart'$old$,
      $new$when o.template_key in ('all-our-sundays','for-those-days','the-rose-i-kept','im-sorry-for-her','im-sorry-for-him') and o.template_version=2 and exists(
      select 1 from foreverlink_private.products p where p.id=o.product_id and p.slug=o.template_key
        and p.template_key=o.template_key and p.template_version=o.template_version)
      then case o.template_key
        when 'all-our-sundays' then 'sundays'
        when 'for-those-days' then 'letters'
        when 'the-rose-i-kept' then 'rose'
        when 'im-sorry-for-her' then 'sorryher'
        when 'im-sorry-for-him' then 'sorryhim' end
    when o.template_key='miles-apart'$new$),
    ('foreverlink_private.admin_whatsapp_task(uuid,jsonb)',
      $old$'clock','wishes','book'$old$,
      $new$'clock','wishes','book','sundays','letters','rose','sorryher','sorryhim'$new$)
  ) as patches(signature,old_text,new_text)
  loop
    definition:=pg_get_functiondef(patch.signature::regprocedure);
    if length(definition)-length(replace(definition,patch.old_text,'')) <> length(patch.old_text) then
      raise exception 'Unexpected rule in %', patch.signature;
    end if;
    execute replace(definition,patch.old_text,patch.new_text);
  end loop;
end $migration$;
