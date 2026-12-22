-- Some installations added the delivery windows after checkout_coupons, so
-- the original coupon migration could not patch these two functions there.
-- Leave installations with both fixes in place unchanged. The worker will
-- claim existing pending jobs without changing any payments or requeuing mail.
do $migration$
declare
  patch record;
  definition text;
begin
  for patch in select * from (values
    ('foreverlink_private.gift_flow_due(uuid,text)'::regprocedure,
     $old$o.paid_at is not null and o.paid_at+$old$,
     $new$coalesce(o.paid_at,o.coupon_confirmed_at) is not null and coalesce(o.paid_at,o.coupon_confirmed_at)+$new$),
    ('foreverlink_private.schedule_gift_delivery_window()'::regprocedure,
     $old$select paid_at into confirmed_at$old$,
     $new$select coalesce(paid_at,coupon_confirmed_at) into confirmed_at$new$)
  ) as changes(target, original, replacement) loop
    definition := pg_get_functiondef(patch.target);
    if strpos(definition,patch.replacement)>0 and strpos(definition,patch.original)=0 then
      continue;
    end if;
    if strpos(definition,patch.replacement)>0 or
       length(definition)-length(replace(definition,patch.original,''))<>length(patch.original) then
      raise exception 'Unexpected delivery window definition in %',patch.target;
    end if;
    execute replace(definition,patch.original,patch.replacement);
  end loop;
end $migration$;
