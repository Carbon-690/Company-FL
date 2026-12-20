-- Register disabled v2 contracts only. The isolated development seed enables local fixtures.
insert into foreverlink_private.personalization_schemas(template_key,version,max_photos,max_videos,allowed_keys)
values
 ('birthday-airmail',2,8,0,array['recipient', 'sender', 'message', 'age', 'photos', 'captions', 'notes', 'plan_titles', 'plan_details', 'sign', 'goodbye']),
 ('birthday-picnic',2,8,0,array['recipient', 'sender', 'message', 'age', 'photos', 'captions', 'sign', 'ps', 'caption', 'ticket_title', 'ticket_note', 'music']),
 ('a-year-together',2,6,0,array['recipient', 'sender', 'message', 'year', 'days', 'plays', 'intro', 'day_note', 'stat_values', 'stat_labels', 'stat_notes', 'photos', 'titles', 'months', 'captions', 'track', 'artist', 'promises', 'closing', 'postscript', 'music']),
 ('girlfriend-board-exam',2,0,0,array['recipient', 'sender', 'message', 'questions', 'closing_note', 'music']),
 ('boyfriend-board-exam',2,0,0,array['recipient', 'sender', 'message', 'questions', 'closing_note', 'music']);

insert into foreverlink_private.template_releases(template_key,template_version,schema_version,adapter_version,origin,base_url,release_identity,enabled)
select k,2,2,1,'https://'||k||'.invalid','https://'||k||'.invalid/v2/','pending-publication',false
from unnest(array['birthday-airmail','birthday-picnic','a-year-together','girlfriend-board-exam','boyfriend-board-exam']) as gift(k);

-- Validate writing and counts. The shared validator enforces the key allowlist,
-- aggregate byte limit, upload ownership, readiness, uniqueness and MIME types.
create function foreverlink_private.validate_story_fields(gift text, d jsonb, final boolean)
returns void language plpgsql immutable set search_path='' as $$
declare
  parcel boolean := gift='birthday-airmail';
  picnic boolean := gift='birthday-picnic';
  annual boolean := gift='a-year-together';
  exam boolean := gift in ('girlfriend-board-exam','boyfriend-board-exam');
  name_limit integer := case when parcel then 25 when exam then 32 else 24 end;
  n integer;
  y integer;
  rule record;
  item jsonb;
  q jsonb;
  k text;
begin
  for rule in select * from (values
    ('recipient',name_limit,true), ('sender',name_limit,true),
    ('message',case when exam then 600 when annual then 2400 else 3000 end,true),
    ('age',3,parcel), ('sign',case when picnic then 80 else 100 end,false),
    ('goodbye',68,false), ('ps',270,false), ('caption',52,false),
    ('ticket_title',35,picnic and coalesce(d->>'ticket_note','') ~ '[^[:space:]]'),
    ('ticket_note',110,false), ('closing_note',300,false),
    ('year',4,annual), ('days',3,annual), ('plays',6,annual), ('intro',180,annual),
    ('day_note',145,annual), ('track',36,annual), ('artist',55,false),
    ('closing',30,false), ('postscript',29,false)
  ) fields(field,lim,needed) loop
    if (d ? rule.field and (jsonb_typeof(d->rule.field)<>'string' or char_length(d->>rule.field)>rule.lim))
      or (final and rule.needed and coalesce(d->>rule.field,'') !~ '[^[:space:]]') then
      raise exception using errcode='P0001',message='Check the writing and required fields for this gift.';
    end if;
  end loop;
  if exam then
    if not final and not d ? 'questions' then return; end if;
    if jsonb_typeof(d->'questions') is distinct from 'array' or jsonb_array_length(d->'questions')>20
      or (final and jsonb_array_length(d->'questions')<1) then
      raise exception using errcode='P0001',message='Choose 1 to 20 questions.';
    end if;
    for q in select value from jsonb_array_elements(d->'questions') loop
      if jsonb_typeof(q)<>'object' or q-array['question','choices','answer','reaction','dare']<>'{}'::jsonb then
        raise exception using errcode='P0001',message='Check your question fields.';
      end if;
      foreach k in array array['question','reaction','dare','answer'] loop
        if (q ? k and (jsonb_typeof(q->k)<>'string' or char_length(q->>k)>case when k='answer' then 1 else 120 end))
          or (final and k<>'reaction' and coalesce(q->>k,'') !~ '[^[:space:]]') then
          raise exception using errcode='P0001',message='Check your question, answer and dare.';
        end if;
      end loop;
      if not final and not q ? 'choices' then continue; end if;
      if jsonb_typeof(q->'choices') is distinct from 'array' or jsonb_array_length(q->'choices')>6
        or (final and (jsonb_array_length(q->'choices')<2 or q->>'answer' !~ '^[A-F]$'
          or ascii(q->>'answer')-64>jsonb_array_length(q->'choices'))) then
        raise exception using errcode='P0001',message='Choose the correct answer from 2 to 6 choices.';
      end if;
      for item in select value from jsonb_array_elements(q->'choices') loop
        if jsonb_typeof(item)<>'string' or char_length(item#>>'{}')>60 or (final and item#>>'{}' !~ '[^[:space:]]') then
          raise exception using errcode='P0001',message='Check your answer choices.';
        end if;
      end loop;
    end loop;
    return;
  end if;
  if d ? 'photos' and jsonb_typeof(d->'photos')<>'array' then
    raise exception using errcode='P0001',message='Check your photos.';
  end if;
  n:=coalesce(jsonb_array_length(d->'photos'),0);
  if final and ((parcel and n not between 1 and 8) or (annual and n not between 5 and 6)
     or (annual and n=5 and coalesce(d->>'postscript','') ~ '[^[:space:]]')
     or (not exam and not d ? 'photos')) then
    raise exception using errcode='P0001',message='Check your photo count and the last photo note.';
  end if;
  if final and coalesce(d->>'age','')<>'' and d->>'age' !~ '^[1-9][0-9]{0,2}$' then
    raise exception using errcode='P0001',message='Enter an age from 1 to 999.';
  end if;
  if annual and final then
    if d->>'year' !~ '^[1-9][0-9]{3}$' or d->>'year'='9999' or d->>'days' !~ '^(0|[1-9][0-9]{0,2})$'
       or d->>'plays' !~ '^(0|[1-9][0-9]{0,5})$' then
      raise exception using errcode='P0001',message='Check your year, days and play count.';
    end if;
    y:=(d->>'year')::int;
    if (d->>'days')::int>make_date(y+1,1,1)-make_date(y,1,1) then
      raise exception using errcode='P0001',message='Check the days in your chosen year.';
    end if;
  end if;
  for rule in select * from (values
    ('notes',1,5,108,parcel), ('plan_titles',3,3,32,parcel), ('plan_details',3,3,71,parcel),
    ('captions',case when annual then 5 else n end,case when annual then 5 else 8 end,
       case when parcel then 62 when picnic then 110 else 150 end,true),
    ('stat_values',6,6,8,annual), ('stat_labels',6,6,30,annual), ('stat_notes',6,6,210,annual),
    ('titles',5,5,29,annual), ('months',5,5,9,annual), ('promises',4,4,88,annual)
  ) fields(field,minimum,maximum,lim,applies) loop
    if not rule.applies or (not final and not d ? rule.field) then continue; end if;
    if jsonb_typeof(d->rule.field) is distinct from 'array' or jsonb_array_length(d->rule.field)>rule.maximum
      or (final and (jsonb_array_length(d->rule.field)<rule.minimum
        or (rule.field='captions' and jsonb_array_length(d->rule.field)<>rule.minimum))) then
      raise exception using errcode='P0001',message='Check the number of notes, captions or memories.';
    end if;
    for item in select value from jsonb_array_elements(d->rule.field) loop
      if jsonb_typeof(item)<>'string' or char_length(item#>>'{}')>rule.lim
        or (final and not picnic and item#>>'{}' !~ '[^[:space:]]')
        or (final and rule.field='months' and item#>>'{}' not in
          ('January','February','March','April','May','June','July','August','September','October','November','December')) then
        raise exception using errcode='P0001',message='Check the text for each memory or note.';
      end if;
    end loop;
  end loop;
end $$;
revoke all on function foreverlink_private.validate_story_fields(text,jsonb,boolean) from public, anon, authenticated;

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
    execute replace(definition,gate,gate||$new$,'birthday-airmail','birthday-picnic','a-year-together','girlfriend-board-exam','boyfriend-board-exam'$new$);
  end loop;

  for patch in select * from (values
    ('public.fl_production_before_gift_delivery(text,uuid,jsonb)',
      $old$if (o.template_key='missing-you-oclock' and v_type$old$,
      $new$if (o.template_key in ('boyfriend-board-exam','girlfriend-board-exam') and v_type<>'audio/mpeg')
       or (o.template_key='birthday-airmail' and v_type not in ('image/jpeg','image/png','image/webp'))
       or (o.template_key in ('birthday-picnic','a-year-together') and v_type not in ('image/jpeg','image/png','image/webp','audio/mpeg')) then
       raise exception using errcode='P0001',message='Choose a supported file for this gift.';
     end if;
     if (o.template_key='missing-you-oclock' and v_type$new$),
    ('foreverlink_private.validate_personalization(uuid,jsonb,integer,boolean)',
      $old$'miles-apart','missing-you-oclock','make-some-wishes','birthday-book'$old$,
      $new$'miles-apart','missing-you-oclock','make-some-wishes','birthday-book','birthday-airmail','birthday-picnic','a-year-together','girlfriend-board-exam','boyfriend-board-exam'$new$),
    ('foreverlink_private.validate_personalization(uuid,jsonb,integer,boolean)',
      $old$if o.template_key='miles-apart' then$old$,
      $new$if o.template_key in ('birthday-airmail','birthday-picnic','a-year-together','girlfriend-board-exam','boyfriend-board-exam') then
   perform foreverlink_private.validate_story_fields(o.template_key,p_data,p_final);
 end if;
 if o.template_key='miles-apart' then$new$),
    ('foreverlink_private.validate_personalization(uuid,jsonb,integer,boolean)',
      $old$'birthday-book','missing-you-oclock') then rule.max_photos$old$,
      $new$'birthday-book','missing-you-oclock','birthday-airmail','birthday-picnic','a-year-together','girlfriend-board-exam','boyfriend-board-exam') then rule.max_photos$new$),
    ('foreverlink_private.validate_personalization(uuid,jsonb,integer,boolean)',
      $old$'missing-you-oclock','birthday-book') then 1$old$,
      $new$'missing-you-oclock','birthday-book','birthday-picnic','a-year-together','girlfriend-board-exam','boyfriend-board-exam') then 1$new$),
    ('foreverlink_private.validate_personalization(uuid,jsonb,integer,boolean)',
      $old$'missing-you-oclock','birthday-book') then array['audio/mpeg']$old$,
      $new$'missing-you-oclock','birthday-book','birthday-picnic','a-year-together','girlfriend-board-exam','boyfriend-board-exam') then array['audio/mpeg']$new$),
    ('foreverlink_private.validate_personalization(uuid,jsonb,integer,boolean)',
      $old$'miles-apart','make-some-wishes') and expected_photos$old$,
      $new$'miles-apart','make-some-wishes','birthday-airmail','birthday-picnic','a-year-together','girlfriend-board-exam','boyfriend-board-exam') and expected_photos$new$),
    ('foreverlink_private.product_payload(text,jsonb)',
      $old$'missing-you-oclock','birthday-book') and p_data ? 'music'$old$,
      $new$'missing-you-oclock','birthday-book','birthday-picnic','a-year-together','girlfriend-board-exam','boyfriend-board-exam') and p_data ? 'music'$new$),
    ('foreverlink_private.delivery_card(foreverlink_private.orders)',
      $old$when o.template_key='miles-apart'$old$,
      $new$when o.template_key in ('birthday-airmail','birthday-picnic','a-year-together','girlfriend-board-exam','boyfriend-board-exam') and o.template_version=2 and exists(
      select 1 from foreverlink_private.products p where p.id=o.product_id and p.slug=o.template_key
        and p.template_key=o.template_key and p.template_version=o.template_version)
      then case o.template_key
        when 'birthday-airmail' then 'airmail'
        when 'birthday-picnic' then 'picnic'
        when 'a-year-together' then 'year'
        when 'girlfriend-board-exam' then 'girlfriend'
        when 'boyfriend-board-exam' then 'boyfriend' end
    when o.template_key='miles-apart'$new$),
    ('foreverlink_private.admin_whatsapp_task(uuid,jsonb)',
      $old$'clock','wishes','book'$old$,
      $new$'clock','wishes','book','airmail','picnic','year','girlfriend','boyfriend'$new$)
  ) as patches(signature,old_text,new_text)
  loop
    definition:=pg_get_functiondef(patch.signature::regprocedure);
    if length(definition)-length(replace(definition,patch.old_text,'')) <> length(patch.old_text) then
      raise exception 'Unexpected rule in %', patch.signature;
    end if;
    execute replace(definition,patch.old_text,patch.new_text);
  end loop;
end $migration$;
