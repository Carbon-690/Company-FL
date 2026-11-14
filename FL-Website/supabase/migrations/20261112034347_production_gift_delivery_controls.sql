-- Deployment credentials do not activate outbound messages. The authenticated
-- worker supplies enabled channels; paused work must not spend attempts or keep
-- content cleanup and artifact preparation behind a notification backlog.
alter function public.fl_production(text,uuid,jsonb) rename to fl_production_before_delivery_controls;
revoke all on function public.fl_production_before_delivery_controls(text,uuid,jsonb) from public,anon,authenticated,service_role;
create function public.fl_production(p_action text,p_actor uuid default null,p_payload jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
declare result jsonb; channels jsonb; v_limit integer; v_now timestamptz:=clock_timestamp(); o foreverlink_private.orders%rowtype; admission boolean;
begin
 if p_action='personalizations.lock' then
  select * into o from foreverlink_private.orders where id=(p_payload->>'order_id')::uuid and current_owner_id=p_actor for update;
  if o.kind='free' and not exists(select 1 from foreverlink_private.personalizations where order_id=o.id and locked_at is not null) then
   select registered_free_enabled into admission from foreverlink_private.settings where singleton for share;
   if admission is distinct from true then raise exception using errcode='P0001',message='Free gift claims are temporarily unavailable. Your draft is saved.'; end if;
  end if;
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
    and (kind not like 'notification.%' or channels ? coalesce(payload->>'channel','email'))
   order by available_at,id for update skip locked limit v_limit
  ), claimed as (
   update foreverlink_private.jobs j set status='running',lease_until=v_now+interval '5 minutes',lease_token=gen_random_uuid(),attempts=attempts+1
   from candidates c where j.id=c.id returning j.*
  ) select coalesce(jsonb_agg(jsonb_build_object('id',id,'kind',kind,'order_id',order_id,'payload',payload,'attempts',attempts,'lease_token',lease_token,'lease_until',lease_until)),'[]'::jsonb) into result from claimed;
  return jsonb_build_object('jobs',result);
 end if;
 result:=public.fl_production_before_delivery_controls(p_action,p_actor,p_payload);
 if p_action='catalog.list' then
  return result||jsonb_build_object('capabilities',jsonb_build_object(
   'free_claims_enabled',(select registered_free_enabled from foreverlink_private.settings where singleton),
   'artifacts_enabled',exists(select 1 from foreverlink_private.template_releases where enabled and template_version=2)));
 end if;
 return result;
end $$;
revoke all on function public.fl_production(text,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.fl_production(text,uuid,jsonb) to service_role;

-- The renderer and signed delivery pipeline now exist. Keep the admin-only
-- operational switch; the Edge boundary additionally requires configured email.
do $patch$
declare definition text; old_text text;
begin
 definition:=pg_get_functiondef('public.fl_operations_before_gift_delivery(text,uuid,jsonb)'::regprocedure);
 old_text:='if p_payload->''registered_free_enabled''=''true''::jsonb then raise exception using errcode=''P0001'',message=''Free gift creation cannot open before the renderer and delivery integrations are available.''; end if;';
 if (length(definition)-length(replace(definition,old_text,'')))/length(old_text)<>1 then raise exception 'Unexpected free claim activation guard.'; end if;
 definition:=replace(definition,old_text,'if p_payload->''registered_free_enabled''=''true''::jsonb and not exists(select 1 from foreverlink_private.products p join foreverlink_private.template_releases r on r.template_key=p.template_key and r.template_version=p.template_version where p.kind=''free'' and p.published and r.enabled and r.template_version=2) then raise exception using errcode=''P0001'',message=''Publish a supported free gift template before opening claims.''; end if;');
 old_text:='registered_free_enabled=false where singleton';
 if (length(definition)-length(replace(definition,old_text,'')))/length(old_text)<>1 then raise exception 'Unexpected free claim settings update.'; end if;
 definition:=replace(definition,old_text,'registered_free_enabled=case when p_payload?''registered_free_enabled'' then (p_payload->>''registered_free_enabled'')::boolean else registered_free_enabled end where singleton');
 execute definition;
end $patch$;
