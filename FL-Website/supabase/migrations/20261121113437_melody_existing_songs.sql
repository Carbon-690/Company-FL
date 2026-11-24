update foreverlink_private.personalization_schemas
set allowed_keys = array_append(allowed_keys, 'use_existing_songs')
where template_key = 'melody-secret' and version = 2
  and not ('use_existing_songs' = any(allowed_keys));

do $migration$
declare
  definition text := pg_get_functiondef('foreverlink_private.validate_personalization(uuid,jsonb,integer,boolean)'::regprocedure);
  anchor text := $anchor$ foreach k in array array['recipient','sender','message','instagram','promise','bucket_list','final_message'] loop$anchor$;
begin
  if (length(definition) - length(replace(definition, anchor, ''))) / length(anchor) <> 1 then
    raise exception 'Unexpected personalization text validation.';
  end if;
  execute replace(definition, anchor, $validation$ if o.template_key = 'melody-secret' and p_data ? 'use_existing_songs' then
  if jsonb_typeof(p_data->'use_existing_songs') is distinct from 'boolean' then
   raise exception using errcode='P0001',message='Choose whether to use the existing songs.';
  end if;
  if p_final and p_data->'use_existing_songs' = 'false'::jsonb
     and (p_data->'music' is null or p_data->'music' = '[]'::jsonb) then
   raise exception using errcode='P0001',message='Add a song or choose Use existing songs.';
  end if;
 end if;
$validation$ || anchor);
end $migration$;

create or replace function foreverlink_private.product_payload(p_template text, p_data jsonb)
returns jsonb language sql immutable set search_path = '' as $$
  select case when p_template = 'hold-me-close' then foreverlink_private.hold_payload(p_data) else
    (p_data - array['photos', 'music', 'use_existing_songs'])
    || case when p_data ? 'photos' then jsonb_build_object('photos', (
      select coalesce(jsonb_agg(jsonb_build_object('id', value) order by ord), '[]'::jsonb)
      from jsonb_array_elements_text(p_data->'photos') with ordinality x(value, ord)
    )) else '{}'::jsonb end
    || case when p_template = 'melody-secret' then jsonb_build_object('music', (
      select coalesce(jsonb_agg(jsonb_build_object('id', value) order by ord), '[]'::jsonb)
      from jsonb_array_elements_text(
        case when p_data->'use_existing_songs' = 'true'::jsonb then '[]'::jsonb
             else coalesce(p_data->'music', '[]'::jsonb) end
      ) with ordinality x(value, ord)
    )) else '{}'::jsonb end
  end;
$$;

-- Recipients can read files listed in the frozen manifest. Keep unused custom
-- tracks in the buyer's draft and exclude them from recipient authorization.
create or replace function foreverlink_private.product_manifest(p_order uuid, p_data jsonb)
returns jsonb language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', u.id, 'bucket', u.bucket, 'path', u.path,
    'content_type', u.content_type, 'size_bytes', u.size_bytes) order by wanted.ord), '[]'::jsonb)
  from (
    select value::uuid id, ord
    from jsonb_array_elements_text(coalesce(p_data->'photos', '[]'::jsonb)) with ordinality x(value, ord)
    union all
    select value::uuid, 100 + ord
    from jsonb_array_elements_text(case
      when p_data->'use_existing_songs' = 'true'::jsonb then '[]'::jsonb
      when jsonb_typeof(p_data->'music') = 'array' then p_data->'music'
      when jsonb_typeof(p_data->'music') = 'string' then jsonb_build_array(p_data->'music')
      else '[]'::jsonb end) with ordinality x(value, ord)
  ) wanted
  join foreverlink_private.uploads u on u.id = wanted.id and u.order_id = p_order and u.status = 'ready';
$$;
