-- Keep the first bucket item in the existing field so older v2 gifts still open.
update foreverlink_private.personalization_schemas
set allowed_keys = allowed_keys || array['first_meeting_note', 'first_date_note', 'proposal_note', 'bucket_list_extra']
where template_key = 'valentine-edition' and version = 2;

do $migration$
declare
 definition text := pg_get_functiondef('foreverlink_private.validate_personalization(uuid,jsonb,integer,boolean)'::regprocedure);
 anchor text := $anchor$ if o.template_key='valentine-edition' then
  foreach k in array array['first_meeting','first_date','proposal_date'] loop$anchor$;
 checks text := $checks$ if o.template_key='valentine-edition' then
  foreach k in array array['first_meeting_note','first_date_note','proposal_note'] loop
   if p_data ? k and (jsonb_typeof(p_data->k) is distinct from 'string' or char_length(p_data->>k)>240) then
    raise exception using errcode='P0001',message='Each timeline note can contain up to 240 characters.';
   end if;
  end loop;
  if p_data ? 'bucket_list_extra' then
   if jsonb_typeof(p_data->'bucket_list_extra') is distinct from 'array' then
    raise exception using errcode='P0001',message='Use separate bucket list items.';
   end if;
   if jsonb_array_length(p_data->'bucket_list_extra')>2 then
    raise exception using errcode='P0001',message='Add up to three bucket list items.';
   end if;
   for x in select value from jsonb_array_elements(p_data->'bucket_list_extra') loop
    if jsonb_typeof(x) is distinct from 'string' or (x#>>'{}') !~ '[^[:space:]]' or char_length(x#>>'{}')>2000 then
     raise exception using errcode='P0001',message='Each bucket list item must contain 1 to 2,000 characters.';
    end if;
   end loop;
  end if;
  foreach k in array array['first_meeting','first_date','proposal_date'] loop$checks$;
begin
 if (length(definition)-length(replace(definition,anchor,'')))/length(anchor)<>1 then
  raise exception 'Unexpected Valentine personalization validation branch.';
 end if;
 execute replace(definition,anchor,checks);
end $migration$;
