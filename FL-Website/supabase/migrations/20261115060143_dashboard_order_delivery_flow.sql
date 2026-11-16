-- Paid gifts have a three-minute preparation window and a two-minute delivery
-- window. These are not-before boundaries, never evidence of inbox delivery.
-- Existing provider receipts, manual WhatsApp facts, and retries stay intact.
create function foreverlink_private.gift_flow_due(p_order uuid,p_phase text) returns boolean
language sql volatile set search_path='' as $$
 select coalesce((select case when o.source='standard' and o.kind='paid' and o.payment_mode='live'
  then o.paid_at is not null and o.paid_at+case p_phase when 'preparation' then interval '3 minutes' else interval '5 minutes' end<=clock_timestamp()
  else true end from foreverlink_private.orders o where o.id=p_order),false);
$$;
revoke all on function foreverlink_private.gift_flow_due(uuid,text) from public,anon,authenticated,service_role;

alter function foreverlink_private.hold_job_ready(uuid) rename to hold_job_ready_before_delivery_flow;
create function foreverlink_private.hold_job_ready(p_order uuid) returns boolean
language sql volatile set search_path='' as $$
 select foreverlink_private.hold_job_ready_before_delivery_flow(p_order)
  and foreverlink_private.gift_flow_due(p_order,'preparation');
$$;
revoke all on function foreverlink_private.hold_job_ready_before_delivery_flow(uuid),foreverlink_private.hold_job_ready(uuid) from public,anon,authenticated,service_role;

-- Old clients may still request private preparation immediately after capture.
-- They can prepare privately, but cannot bypass the release window.
do $patch$
declare definition text:=pg_get_functiondef('public.fl_gift(text,uuid,jsonb)'::regprocedure);
 old_text text:='if r.enabled and can_release then perform foreverlink_private.release_order(o.id,null,a.renderer_version); end if;';
begin
 if (length(definition)-length(replace(definition,old_text,'')))/length(old_text)<>1 then raise exception 'Unexpected gift release branch.'; end if;
 execute replace(definition,old_text,'if r.enabled and can_release and foreverlink_private.gift_flow_due(o.id,''preparation'') then perform foreverlink_private.release_order(o.id,null,a.renderer_version); end if;');
end $patch$;

alter function foreverlink_private.release_order(uuid,uuid,text) rename to release_order_before_delivery_flow;
create function foreverlink_private.release_order(p_order uuid,p_actor uuid,p_version text) returns void
language plpgsql set search_path='' as $$
declare o foreverlink_private.orders%rowtype;
begin
 select * into o from foreverlink_private.orders where id=p_order for update;
 if o.released_at is null and not foreverlink_private.gift_flow_due(p_order,'preparation') then
  raise exception using errcode='P0001',message='Your gift is still in its preparation window.';
 end if;
 perform foreverlink_private.release_order_before_delivery_flow(p_order,p_actor,p_version);
end $$;
revoke all on function foreverlink_private.release_order_before_delivery_flow(uuid,uuid,text),foreverlink_private.release_order(uuid,uuid,text) from public,anon,authenticated,service_role;

create function foreverlink_private.schedule_gift_delivery_window() returns trigger
language plpgsql set search_path='' as $$
declare confirmed_at timestamptz;
begin
 if new.kind='notification.gift_ready' then
  select paid_at into confirmed_at from foreverlink_private.orders
   where id=new.order_id and source='standard' and kind='paid' and payment_mode='live';
  if confirmed_at is not null then new.available_at:=greatest(new.available_at,confirmed_at+interval '5 minutes'); end if;
 end if;
 return new;
end $$;
revoke all on function foreverlink_private.schedule_gift_delivery_window() from public,anon,authenticated,service_role;
create trigger fl_schedule_gift_delivery_window before insert on foreverlink_private.jobs
 for each row execute function foreverlink_private.schedule_gift_delivery_window();

-- Only definitely unsubmitted pending work may be moved to its not-before time.
update foreverlink_private.jobs j set available_at=greatest(j.available_at,o.paid_at+interval '5 minutes')
from foreverlink_private.orders o where j.order_id=o.id and j.kind='notification.gift_ready' and j.status='pending'
 and o.source='standard' and o.kind='paid' and o.payment_mode='live' and o.paid_at is not null
 and o.paid_at+interval '5 minutes'>clock_timestamp()
 and not exists(select 1 from foreverlink_private.delivery_attempts d where d.job_id=j.id and (d.provider_reference is not null or d.status in ('sending','uncertain','accepted','delivered')));

alter function public.fl_production(text,uuid,jsonb) rename to fl_production_before_dashboard_flow;
revoke all on function public.fl_production_before_dashboard_flow(text,uuid,jsonb) from public,anon,authenticated,service_role;
create function public.fl_production(p_action text,p_actor uuid default null,p_payload jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
#variable_conflict use_column
declare o foreverlink_private.orders%rowtype; j foreverlink_private.jobs%rowtype; result jsonb; channels jsonb;
 v_now timestamptz:=clock_timestamp(); v_limit integer;
begin
 if p_action is null or jsonb_typeof(p_payload) is distinct from 'object' then raise exception using errcode='P0001',message='Invalid order request.'; end if;
 if p_action='orders.cancel' then
  -- Match the payment ledger's order -> payment lock order. A checkout that may
  -- still capture must never be hidden or have its private content destroyed.
  select * into o from foreverlink_private.orders where id=(p_payload->>'order_id')::uuid for update;
  if not found or not ((coalesce(o.current_owner_id=p_actor,false) and exists(select 1 from auth.users where id=p_actor and email is not null and email_confirmed_at is not null and not coalesce(is_anonymous,false))) or foreverlink_private.guest_order_access(o,p_payload->>'_guest_hash')) then raise exception using errcode='P0001',message='Order not found or access denied.'; end if;
  if exists(select 1 from foreverlink_private.payments where order_id=o.id and
   (status in ('authorized','captured') or provider_order_id is not null or provider_payment_id is not null or setup_state in ('creating','unknown'))) then
   raise exception using errcode='P0001',message='Payment may still be processing. Check the payment status or contact support before deleting this draft.';
  end if;
  if o.status='CANCELLED' and o.paid_at is null and o.released_at is null and o.source='standard' then return jsonb_build_object('cancelled',true); end if;
  if o.fulfilment_status not in ('draft','submitted') or o.paid_at is not null or o.released_at is not null or o.source<>'standard' then raise exception using errcode='P0001',message='Contact support to cancel this order.'; end if;
  if o.content_deleted_at is not null or o.content_cleanup_started_at is not null then raise exception using errcode='P0001',message='This gift content is no longer available.'; end if;
  update foreverlink_private.orders set status='CANCELLED',fulfilment_status='cancelled',retention_until=v_now where id=o.id;
  update foreverlink_private.free_reservations set status='released' where order_id=o.id and status='reserved';
  insert into foreverlink_private.jobs(kind,order_id,dedupe_key,available_at)
   values('content.delete',o.id,'delete:'||o.id,(select greatest(v_now,coalesce(max(upload_expires_at),v_now)) from foreverlink_private.uploads where order_id=o.id and status<>'deleted')) on conflict(dedupe_key) do nothing;
  return jsonb_build_object('cancelled',true);
 end if;
 if p_action='jobs.claim' then
  if p_actor is not null then raise exception using errcode='P0001',message='Internal worker access required.'; end if;
  channels:=coalesce(p_payload->'_notification_channels','[]'::jsonb);
  if jsonb_typeof(channels) is distinct from 'array' then raise exception using errcode='P0001',message='Invalid notification channels.'; end if;
  if exists(select 1 from jsonb_array_elements(channels) c where jsonb_typeof(c)<>'string' or c#>>'{}' not in ('email','whatsapp')) then raise exception using errcode='P0001',message='Invalid notification channels.'; end if;
  v_limit:=greatest(1,least(coalesce((p_payload->>'limit')::integer,10),50));
  with candidates as (
   select id from foreverlink_private.jobs
   where ((status='pending' and available_at<=v_now) or (status='running' and lease_until<v_now))
    and kind in ('content.delete','upload.delete','notification.custom_release','notification.gift_ready','notification.payment_confirmed','artifact.fulfil')
    and attempts<max_attempts and (kind<>'artifact.fulfil' or foreverlink_private.hold_job_ready(order_id))
    and (kind<>'notification.gift_ready' or foreverlink_private.gift_flow_due(order_id,'delivery'))
    and (kind not like 'notification.%' or channels ? coalesce(payload->>'channel','email'))
    and (coalesce(payload->>'channel','email')<>'whatsapp' or kind='notification.gift_ready')
   order by available_at,id for update skip locked limit v_limit
  ), claimed as (
   update foreverlink_private.jobs j set status='running',lease_until=v_now+interval '5 minutes',lease_token=gen_random_uuid(),attempts=attempts+1
   from candidates c where j.id=c.id returning j.*
  ) select coalesce(jsonb_agg(jsonb_build_object('id',id,'kind',kind,'order_id',order_id,'payload',payload,'attempts',attempts,'lease_token',lease_token,'lease_until',lease_until)),'[]'::jsonb) into result from claimed;
  return jsonb_build_object('jobs',result);
 end if;
 if p_action in ('jobs.prepare','jobs.dispatch') then
  select * into j from foreverlink_private.jobs where id=(p_payload->>'job_id')::uuid;
  if j.kind='notification.gift_ready' and not foreverlink_private.gift_flow_due(j.order_id,'delivery') then
   raise exception using errcode='P0001',message='Gift delivery is scheduled five minutes after payment confirmation.';
  end if;
 end if;
 result:=public.fl_production_before_dashboard_flow(p_action,p_actor,p_payload);
 if p_action='orders.list' then
  result:=jsonb_set(result,'{orders}',coalesce((select jsonb_agg(item) from jsonb_array_elements(result->'orders') item
   where not (item->>'source'='standard' and item->>'status'='CANCELLED' and item->>'paid_at' is null)),'[]'::jsonb));
 end if;
 return result;
end $$;
revoke all on function public.fl_production(text,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.fl_production(text,uuid,jsonb) to service_role;

-- The ordinary lifecycle schedule keeps its existing cadence. A light SQL tick
-- wakes the authenticated worker only for due artifact or initial gift messages.
-- Skip overlapping HTTP work and cool down retries when a channel is disabled.
-- Both schedules share one rotating credential. Check in-flight HTTP requests
-- while holding the same invocation lock, before rotating that credential.
do $patch$
declare definition text:=pg_get_functiondef('foreverlink_private.invoke_worker()'::regprocedure);
 old_text text:='perform pg_advisory_xact_lock(hashtextextended(''foreverlink-worker-invocation'',0));';
begin
 if (length(definition)-length(replace(definition,old_text,'')))/length(old_text)<>1 then raise exception 'Unexpected worker invocation guard.'; end if;
 execute replace(definition,old_text,old_text||'
 if exists(select 1 from foreverlink_private.worker_runs r left join net._http_response h on h.id=r.request_id
  where r.requested_at>clock_timestamp()-interval ''2 minutes'' and h.id is null) then return null; end if;');
end $patch$;

create function foreverlink_private.invoke_due_gift_worker() returns bigint
language plpgsql security definer set search_path='' as $$
declare v_now timestamptz:=clock_timestamp();
begin
 if not exists(select 1 from foreverlink_private.jobs j where j.status='pending' and j.available_at<=v_now and j.attempts<j.max_attempts
  and ((j.kind='artifact.fulfil' and foreverlink_private.hold_job_ready(j.order_id))
   or (j.kind='notification.gift_ready' and j.payload->>'channel'='email' and foreverlink_private.gift_flow_due(j.order_id,'delivery')))) then return null; end if;
 if not pg_try_advisory_xact_lock(hashtextextended('foreverlink-due-gift-worker',0)) then return null; end if;
 if exists(select 1 from foreverlink_private.worker_runs r left join net._http_response h on h.id=r.request_id
  where r.requested_at>v_now-interval '2 minutes' and (h.id is null or r.requested_at>v_now-interval '5 seconds')) then return null; end if;
 return foreverlink_private.invoke_worker();
end $$;
revoke all on function foreverlink_private.invoke_due_gift_worker() from public,anon,authenticated,service_role;
select cron.schedule('foreverlink-gift-delivery','1 second','select foreverlink_private.invoke_due_gift_worker()');
