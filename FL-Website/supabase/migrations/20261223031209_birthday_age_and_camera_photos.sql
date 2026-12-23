-- New Birthday Picnic orders need an age. The camera refers to
-- the existing private album, so no extra upload IDs or URLs are accepted.
update foreverlink_private.personalization_schemas
set allowed_keys = array_append(allowed_keys, 'age')
where template_key='make-some-wishes' and version=2 and not 'age'=any(allowed_keys);

update foreverlink_private.personalization_schemas
set allowed_keys = allowed_keys || array['pose_photos']
where template_key='birthday-picnic' and version=2 and not 'pose_photos'=any(allowed_keys);

do $migration$
declare
  definition text := pg_get_functiondef('foreverlink_private.validate_personalization(uuid,jsonb,integer,boolean)'::regprocedure);
  anchor constant text := $old$if o.template_key in ('missing-you-oclock','make-some-wishes','birthday-book') then$old$;
  checks constant text := $new$if o.template_key='make-some-wishes' and p_data ? 'age' and
    (jsonb_typeof(p_data->'age')<>'string' or char_length(p_data->>'age')>3 or
     (p_final and p_data->>'age'<>'' and p_data->>'age' !~ '^[1-9][0-9]{0,2}$')) then
   raise exception using errcode='P0001',message='Enter an age from 1 to 999.';
 end if;
 if o.template_key='birthday-picnic' and p_final and coalesce(p_data->>'age','') !~ '^[1-9][0-9]{0,2}$' then
   raise exception using errcode='P0001',message='Enter an age from 1 to 999.';
 end if;
 if o.template_key='birthday-picnic' and p_data ? 'pose_photos' then
   if jsonb_typeof(p_data->'pose_photos')<>'array' or jsonb_typeof(p_data->'photos') is distinct from 'array' then
     raise exception using errcode='P0001',message='Choose your camera photos from the album.';
   end if;
   if jsonb_array_length(p_data->'pose_photos')<>4 or exists (
     select 1 from jsonb_array_elements(p_data->'pose_photos') as choices(slot)
     where case
       when jsonb_typeof(slot)<>'string' then true
       when (slot#>>'{}')='' or (slot#>>'{}') ~ '^art:[0-3]$' then false
       when (slot#>>'{}') ~ '^[0-8]$'
       then (slot#>>'{}')::integer > jsonb_array_length(p_data->'photos') else true end
   ) then
     raise exception using errcode='P0001',message='Choose four camera poses from the album or illustrations.';
   end if;
 end if;
 $new$;
begin
  if length(definition)-length(replace(definition,anchor,'')) <> length(anchor) then
    raise exception 'Unexpected birthday gift validation';
  end if;
  execute replace(definition,anchor,checks||anchor);
end $migration$;
