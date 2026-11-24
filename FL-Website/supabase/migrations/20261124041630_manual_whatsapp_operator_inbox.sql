do $$
declare
 old_inbox constant text := 'rudr137p@gmail.com';
 new_inbox constant text := 'mail-admin@foreverlink.online';
 definition text := pg_get_functiondef('foreverlink_private.bind_delivery_job()'::regprocedure);
 old_binding text := quote_literal(old_inbox);
begin
 if (length(definition) - length(replace(definition, old_binding, ''))) <> length(old_binding) then
  raise exception 'Unexpected manual WhatsApp job binding definition.';
 end if;

 alter table foreverlink_private.jobs disable trigger fl_delivery_binding_immutable;
 execute replace(definition, old_binding, quote_literal(new_inbox));

 -- Retarget only unsent requests without an active worker or provider evidence.
 update foreverlink_private.jobs j
 set delivery_binding = jsonb_set(j.delivery_binding, '{operator_email}', to_jsonb(new_inbox))
 where j.kind = 'notification.gift_ready'
  and j.payload->>'channel' = 'whatsapp'
  and j.delivery_binding->>'delivery_mode' = 'manual_whatsapp'
  and j.delivery_binding->>'operator_email' = old_inbox
  and (j.status in ('pending', 'failed', 'awaiting_configuration')
   or (j.status = 'running' and j.lease_until <= now()))
  and not exists (
   select 1 from foreverlink_private.delivery_attempts d
   where d.job_id = j.id
    and (d.provider_reference is not null or d.status in ('sending', 'uncertain', 'accepted', 'delivered'))
  );

 alter table foreverlink_private.jobs enable trigger fl_delivery_binding_immutable;
end $$;
