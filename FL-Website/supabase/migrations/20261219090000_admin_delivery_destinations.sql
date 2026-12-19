-- The admin Operations query already checks the actor through fl_operations_before_gift_delivery.
-- Show the actual transport destination, even after a correction or a manual WhatsApp handoff.
-- Keep the masked field for older clients. Cleanup clears destination_snapshot.
do $migration$
declare
  definition text := pg_get_functiondef('public.fl_operations_before_manual_whatsapp(text,uuid,jsonb)'::regprocedure);
  original text := $sql$foreverlink_private.mask_delivery(d.channel,d.destination_snapshot->>'destination') as destination_masked$sql$;
begin
  if (length(definition) - length(replace(definition, original, ''))) <> length(original) then
    raise exception 'Unexpected admin delivery attempt projection';
  end if;
  execute replace(definition, original, original || $sql$, d.destination_snapshot->>'destination' as destination$sql$);
end $migration$;
