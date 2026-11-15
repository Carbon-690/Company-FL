-- Resends share one allowance per order, across channels/contact revisions.
-- Calendar days reset at midnight in Asia/Kolkata; cooldown crosses midnight.
-- Draft contact saves and the initial release jobs are not resends.
alter table foreverlink_private.delivery_requests add column is_resend boolean not null default false;
update foreverlink_private.delivery_requests r set is_resend=true
from foreverlink_private.orders o where o.id=r.order_id
 and (r.action='delivery.resend' or (r.action='delivery.update' and r.created_at>=o.released_at));
create index delivery_resend_usage on foreverlink_private.delivery_requests(order_id,created_at desc) where is_resend;

create function foreverlink_private.delivery_resend_state(p_order uuid,p_now timestamptz default clock_timestamp()) returns jsonb
language sql volatile set search_path='' as $$
 with boundaries as (
  select (p_now at time zone 'Asia/Kolkata')::date::timestamp at time zone 'Asia/Kolkata' as day_start,
   ((p_now at time zone 'Asia/Kolkata')::date+1)::timestamp at time zone 'Asia/Kolkata' as reset_at
 ), usage as (
  select count(*) filter(where r.created_at>=b.day_start and r.created_at<b.reset_at)::integer as used,
   max(r.created_at)+interval '10 minutes' as cooldown_until,b.reset_at
  from boundaries b left join foreverlink_private.delivery_requests r on r.order_id=p_order and r.is_resend
  group by b.reset_at
 )
 select jsonb_build_object('limit',3,'used',used,'remaining',greatest(0,3-used),'timezone','Asia/Kolkata',
  'reset_at',reset_at,'server_now',p_now,
  'cooldown_until',case when cooldown_until>p_now then cooldown_until end,
  'available_at',greatest(p_now,cooldown_until,case when used>=3 then reset_at end)) from usage;
$$;
revoke all on function foreverlink_private.delivery_resend_state(uuid,timestamptz) from public,anon,authenticated,service_role;

-- Keep the owning delivery handler's authorization, job -> order lock order,
-- idempotency, ambiguous-provider and manual WhatsApp protections intact.
-- Its request replay branch precedes this guard. Job insertion and usage remain
-- in the same transaction, so queue failures never consume the allowance.
do $patch$
declare definition text:=pg_get_functiondef('public.fl_production_before_delivery_controls(text,uuid,jsonb)'::regprocedure);
 old_text text; new_text text;
begin
 old_text:=$old$if (select count(*) from foreverlink_private.delivery_requests where order_id=o.id and created_at>v_now-interval '24 hours')>=10 or (select count(*) from foreverlink_private.delivery_requests where order_id=o.id)>=100 then raise exception using errcode='P0001',message='Delivery request limit reached. Contact support.'; end if;$old$;
 new_text:=$new$if o.released_at is not null then
   -- Read the clock after the existing locks, including time spent waiting.
   v_now:=clock_timestamp();
   v_result:=foreverlink_private.delivery_resend_state(o.id,v_now);
   if (v_result->>'remaining')::integer=0 or (v_result->>'available_at')::timestamptz>v_now then
    return jsonb_build_object('queued',false,'reason',case when (v_result->>'remaining')::integer=0 then 'daily_limit' else 'cooldown' end,
     'order',foreverlink_private.order_projection(o,p_actor,false,foreverlink_private.guest_order_access(o,p_payload->>'_guest_hash'))||jsonb_build_object('delivery_resend',v_result));
   end if;
  elsif (select count(*) from foreverlink_private.delivery_requests where order_id=o.id and created_at>v_now-interval '24 hours')>=10
   or (select count(*) from foreverlink_private.delivery_requests where order_id=o.id)>=100 then
   -- Retain the existing abuse guard for contact saves before release.
   raise exception using errcode='P0001',message='Delivery request limit reached. Contact support.';
  end if;$new$;
 if (length(definition)-length(replace(definition,old_text,'')))/length(old_text)<>1 then raise exception 'Unexpected delivery rate guard.'; end if;
 definition:=replace(definition,old_text,new_text);
 old_text:='insert into foreverlink_private.delivery_requests(order_id,request_key,action,facts,revision) values(o.id,v_key,p_action,v_facts,v_revision);';
 new_text:='insert into foreverlink_private.delivery_requests(order_id,request_key,action,facts,revision,is_resend) values(o.id,v_key,p_action,v_facts,v_revision,o.released_at is not null);';
 if (length(definition)-length(replace(definition,old_text,'')))/length(old_text)<>1 then raise exception 'Unexpected delivery request ledger insert.'; end if;
 definition:=replace(definition,old_text,new_text);
 -- These responses follow the same owner/guest authorization above. Include
 -- guest checkout delivery facts on success and idempotent replay as well.
 old_text:=$old$return jsonb_build_object('queued',true,'duplicate',true,'order',foreverlink_private.order_projection(o,p_actor));$old$;
 new_text:=$new$return jsonb_build_object('queued',true,'duplicate',true,'order',foreverlink_private.order_projection(o,p_actor,false,foreverlink_private.guest_order_access(o,p_payload->>'_guest_hash')));$new$;
 if (length(definition)-length(replace(definition,old_text,'')))/length(old_text)<>1 then raise exception 'Unexpected delivery replay response.'; end if;
 definition:=replace(definition,old_text,new_text);
 old_text:=$old$return jsonb_build_object('queued',o.released_at is not null,'order',foreverlink_private.order_projection(o,p_actor));$old$;
 new_text:=$new$return jsonb_build_object('queued',o.released_at is not null,'order',foreverlink_private.order_projection(o,p_actor,false,foreverlink_private.guest_order_access(o,p_payload->>'_guest_hash')));$new$;
 if (length(definition)-length(replace(definition,old_text,'')))/length(old_text)<>1 then raise exception 'Unexpected delivery success response.'; end if;
 execute replace(definition,old_text,new_text);
end $patch$;

-- Existing projections decide who can see private delivery facts. Attach usage
-- only to that authorized projection, including guest checkout access.
alter function foreverlink_private.order_projection(foreverlink_private.orders,uuid,boolean,boolean) rename to order_projection_before_resend_limits;
create function foreverlink_private.order_projection(p foreverlink_private.orders,actor uuid,is_admin boolean default false,checkout_access boolean default false) returns jsonb
language plpgsql volatile set search_path='' as $$
declare result jsonb;
begin
 result:=foreverlink_private.order_projection_before_resend_limits(p,actor,is_admin,checkout_access);
 if result?'delivery_status' then result:=result||jsonb_build_object('delivery_resend',foreverlink_private.delivery_resend_state(p.id)); end if;
 return result;
end $$;
revoke all on function foreverlink_private.order_projection_before_resend_limits(foreverlink_private.orders,uuid,boolean,boolean),
 foreverlink_private.order_projection(foreverlink_private.orders,uuid,boolean,boolean) from public,anon,authenticated,service_role;
