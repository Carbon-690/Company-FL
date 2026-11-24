-- Use the shared optional PIN flow for Constellation Love. Leave buyer
-- authorization, PIN storage, and recipient session invalidation in place.
do $migration$
declare
  definition text:=pg_get_functiondef('public.fl_production_before_gift_delivery(text,uuid,jsonb)'::regprocedure);
  patch record;
begin
  for patch in select * from (values
    ($before$elsif p_action='orders.pin.update' then
     if o.template_key='night-sky-love' then
       raise exception using errcode='P0001',message='This gift does not support a buyer-configured PIN.';
     end if;$before$,
     $after$elsif p_action='orders.pin.update' then$after$),
    ($before$if p_action='personalizations.update' then
     if o.template_key='night-sky-love' and p_payload ? '_pin_hash' then
       raise exception using errcode='P0001',message='This gift does not support a buyer-configured PIN.';
     end if;$before$,
     $after$if p_action='personalizations.update' then$after$)
  ) as patches(old_text,new_text) loop
    if length(definition)-length(replace(definition,patch.old_text,''))<>length(patch.old_text) then
      raise exception 'Unexpected Constellation Love PIN guard for %', patch.new_text;
    end if;
    definition:=replace(definition,patch.old_text,patch.new_text);
  end loop;
  execute definition;
end $migration$;
