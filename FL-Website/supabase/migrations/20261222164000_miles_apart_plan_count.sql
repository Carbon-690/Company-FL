-- Limit the change to the Miles Apart branch. Other products also validate promises.
do $migration$
declare
  definition text := pg_get_functiondef('foreverlink_private.validate_personalization(uuid,jsonb,integer,boolean)'::regprocedure);
  old_rule constant text := $old$or jsonb_array_length(p_data->'promises')<>5) then
    raise exception using errcode='P0001',message='Use three to five complete memories and five plans.';$old$;
  new_rule constant text := $new$or jsonb_array_length(p_data->'promises') not between 1 and 5) then
    raise exception using errcode='P0001',message='Use three to five complete memories and one to five plans.';$new$;
begin
  if length(definition)-length(replace(definition,old_rule,'')) <> length(old_rule) then
    raise exception 'Unexpected Miles Apart plan validation';
  end if;
  definition := replace(definition,old_rule,new_rule);
  definition := replace(definition,'Check your memories and five plans.','Check your memories and plans.');
  execute replace(definition,'Check your names, heading, day counts, letter and attachment message.',
    'Check your names, day counts and letter.');
end $migration$;
