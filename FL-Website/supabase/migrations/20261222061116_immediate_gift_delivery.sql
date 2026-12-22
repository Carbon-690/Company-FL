-- Confirmation makes the gift eligible for the next worker pass. Existing
-- settlement, release, channel, lease and retry checks remain in force.
create or replace function foreverlink_private.gift_flow_due(p_order uuid,p_phase text)
returns boolean language sql volatile set search_path='' as $$
  select coalesce((select case
    when o.source='standard' and o.kind='paid' and o.payment_mode='live'
      then coalesce(o.paid_at,o.coupon_confirmed_at)<=clock_timestamp()
    else true end
    from foreverlink_private.orders o where o.id=p_order),false);
$$;

-- Keep the confirmation floor and respect any later explicit job schedule.
create or replace function foreverlink_private.schedule_gift_delivery_window()
returns trigger language plpgsql set search_path='' as $$
declare confirmed_at timestamptz;
begin
  if new.kind='notification.gift_ready' then
    select coalesce(paid_at,coupon_confirmed_at) into confirmed_at
    from foreverlink_private.orders
    where id=new.order_id and source='standard' and kind='paid' and payment_mode='live';
    if confirmed_at is not null then
      new.available_at:=greatest(new.available_at,confirmed_at);
    end if;
  end if;
  return new;
end $$;
revoke all on function foreverlink_private.gift_flow_due(uuid,text),
  foreverlink_private.schedule_gift_delivery_window() from public,anon,authenticated,service_role;

-- The dashboard wrapper has a different name depending on whether coupons
-- were installed first. Change only its rejection text and the legacy enqueue.
do $migration$
declare
  patch record;
  target regprocedure;
  definition text;
begin
  for patch in select * from (values
    ('foreverlink_private','release_order',
     'Your gift is still in its preparation window.', 'Your order is awaiting confirmation.'),
    ('public','fl_production%',
     'Gift delivery is scheduled five minutes after payment confirmation.', 'Gift delivery requires a confirmed order.'),
    ('public','fl_backend',
     $old$'awaiting_implementation',v_now+interval '5 minutes'+random()*interval '5 minutes'$old$,
     $new$'awaiting_implementation',v_now$new$)
  ) as changes(namespace, routine, original, replacement) loop
    select p.oid::regprocedure, pg_get_functiondef(p.oid) into strict target, definition
    from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where n.nspname=patch.namespace and p.proname like patch.routine and strpos(p.prosrc,patch.original)>0;
    if length(definition)-length(replace(definition,patch.original,''))<>length(patch.original) then
      raise exception 'Unexpected delivery definition in %',target;
    end if;
    execute replace(definition,patch.original,patch.replacement);
  end loop;
end $migration$;
