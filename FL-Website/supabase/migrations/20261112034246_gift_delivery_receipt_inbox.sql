-- Verified provider receipts can precede the worker's local acceptance commit.
-- Keep only normalized receipt facts, never destinations, messages or gift URLs.
create table foreverlink_private.notification_receipt_inbox (
 id text primary key,
 channel text not null check(channel in ('email','whatsapp')),
 provider_event_id text not null check(char_length(provider_event_id) between 1 and 200),
 provider_reference text not null check(char_length(provider_reference) between 1 and 300),
 event_type text not null check(event_type in ('delivered','failed')),
 occurred_at timestamptz not null,
 received_at timestamptz not null default clock_timestamp(),
 facts jsonb not null check(jsonb_typeof(facts)='object'),
 state text not null default 'pending' check(state in ('pending','rejected')),
 rejection_code text check(rejection_code is null or rejection_code='receipt_not_applicable'),
 last_replayed_at timestamptz,
 unique(channel,provider_event_id)
);
create index fl_notification_inbox_reference on foreverlink_private.notification_receipt_inbox(channel,provider_reference,occurred_at,id);
create index fl_notification_inbox_retention on foreverlink_private.notification_receipt_inbox(received_at,id);
alter table foreverlink_private.notification_receipt_inbox enable row level security;
revoke all on foreverlink_private.notification_receipt_inbox from public,anon,authenticated,service_role;
comment on table foreverlink_private.notification_receipt_inbox is 'Service RPC only: verified normalized unmatched receipts retained for 7 days. Admission limits: 10,000 total, 5,000 per channel, 100 per provider reference. Correlation uses channel/provider ID only; rejected correlations remain minimal reconciliation evidence.';

-- Preserve the existing receipt implementation's timing, event audit, delivered
-- and failed history, release checks and immutable hosting behavior verbatim.
alter function public.fl_delivery(text,uuid,jsonb) rename to fl_delivery_before_receipt_inbox;
revoke all on function public.fl_delivery_before_receipt_inbox(text,uuid,jsonb) from public,anon,authenticated,service_role;

create function public.fl_delivery(p_action text,p_actor uuid default null,p_payload jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 i foreverlink_private.notification_receipt_inbox%rowtype;
 e foreverlink_private.notification_events%rowtype;
 v_channel text; v_reference text; v_type text; v_event text; v_id text;
 v_at timestamptz; v_now timestamptz:=clock_timestamp(); v_facts jsonb; v_result jsonb;
 v_reference_row record; v_replayed integer:=0; v_rejected integer:=0; v_cleaned integer:=0; v_references integer:=0;
begin
 if p_actor is not null or p_action is null or p_action not in ('notification.receipt','notification.replay','notification.sweep') then
   raise exception using errcode='P0001',message='Internal delivery receipt access is required.';
 end if;
 if p_payload is null or jsonb_typeof(p_payload)<>'object' then raise exception using errcode='P0001',message='Invalid delivery receipt.'; end if;
 if p_action='notification.sweep' then
   if p_payload<>'{}'::jsonb then raise exception using errcode='P0001',message='Invalid delivery receipt sweep.'; end if;
 elsif p_action='notification.replay' then
   if p_payload-array['channel','provider_reference']<>'{}'::jsonb then raise exception using errcode='P0001',message='Invalid delivery receipt replay.'; end if;
 else
   if p_payload-array['event_id','channel','provider_reference','event_type','occurred_at']<>'{}'::jsonb then raise exception using errcode='P0001',message='Invalid delivery receipt.'; end if;
 end if;
 if p_action<>'notification.sweep' then
   v_channel:=p_payload->>'channel'; v_reference:=p_payload->>'provider_reference';
   if v_channel is null or v_channel not in ('email','whatsapp') or char_length(btrim(coalesce(v_reference,''))) not between 1 and 300 then raise exception using errcode='P0001',message='Invalid delivery receipt identifiers.'; end if;
 end if;
 if p_action='notification.receipt' then
   v_type:=p_payload->>'event_type'; v_event:=p_payload->>'event_id';
   if v_type is null or v_type not in ('delivered','failed') or char_length(btrim(coalesce(v_event,''))) not between 1 and 200 then raise exception using errcode='P0001',message='Invalid delivery receipt identifiers.'; end if;
   if jsonb_typeof(p_payload->'occurred_at') is distinct from 'string' or coalesce(p_payload->>'occurred_at','') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}(\.[0-9]{1,6})?(Z|[+-][0-9]{2}:[0-9]{2})$' then raise exception using errcode='P0001',message='A valid provider event timestamp is required.'; end if;
   v_at:=(p_payload->>'occurred_at')::timestamptz;
   if not isfinite(v_at) or v_at>v_now+interval '1 minute' then raise exception using errcode='P0001',message='Delivery receipt time is invalid.'; end if;
   v_id:=v_channel||':'||v_event;
   v_facts:=jsonb_build_object('channel',v_channel,'provider_reference',v_reference,'event_type',v_type,'occurred_at',v_at);
 end if;

 -- One short transaction lock makes bounded admission and identity checks across
 -- the inbox/final audit atomic. No provider I/O happens while this lock is held.
 -- All wrapper paths use this order before the unchanged core's event/job locks.
 perform pg_advisory_xact_lock(hashtextextended('notification-receipt-inbox',0));

 if p_action='notification.receipt' then
   select * into e from foreverlink_private.notification_events where id=v_id;
   if found then
     -- The core checks exact normalized facts and returns its existing duplicate
     -- response, including immutable provider/job correlation.
     return public.fl_delivery_before_receipt_inbox(p_action,null,p_payload);
   end if;
   select * into i from foreverlink_private.notification_receipt_inbox where id=v_id;
   if found and i.facts is distinct from v_facts then raise exception using errcode='P0001',message='Provider receipt event identity conflict.'; end if;
   if exists(select 1 from foreverlink_private.delivery_attempts where channel=v_channel and provider_reference=v_reference) then
     v_result:=public.fl_delivery_before_receipt_inbox(p_action,null,p_payload);
     delete from foreverlink_private.notification_receipt_inbox where id=v_id;
     return v_result;
   end if;
   if i.id is not null then
     return jsonb_build_object('recorded',false,'buffered',true,'duplicate',true,'reconciliation_required',i.state='rejected');
   end if;
 end if;

 -- Retention cleanup is deliberately bounded; no unbounded background loop is
 -- needed, and duplicates never extend a receipt's first-received lifetime.
 delete from foreverlink_private.notification_receipt_inbox where id in
   (select id from foreverlink_private.notification_receipt_inbox where received_at<v_now-interval '7 days' order by received_at,id limit 1000);
 get diagnostics v_cleaned=row_count;

 if p_action='notification.receipt' then
   if (select count(*) from foreverlink_private.notification_receipt_inbox)>=10000
      or (select count(*) from foreverlink_private.notification_receipt_inbox where channel=v_channel)>=5000
      or (select count(*) from foreverlink_private.notification_receipt_inbox where channel=v_channel and provider_reference=v_reference)>=100 then
     -- Fail visibly so the signed provider callback can retry, never acknowledge
     -- a fact that could not be durably saved and never evict newer evidence.
     raise exception using errcode='P0001',message='Delivery receipt inbox capacity reached; reconciliation is required.';
   end if;
   insert into foreverlink_private.notification_receipt_inbox(id,channel,provider_event_id,provider_reference,event_type,occurred_at,facts)
   values(v_id,v_channel,v_event,v_reference,v_type,v_at,v_facts);
   return jsonb_build_object('recorded',false,'buffered',true,'duplicate',false);

 elsif p_action='notification.sweep' then
   -- A worker restart recovers a lost immediate replay. Rejected correlations
   -- require explicit replay/reconciliation, so one poison event cannot starve
   -- the bounded sweep. At most 20 references * 100 events are visited per call.
   for v_reference_row in
     select q.channel,q.provider_reference,min(q.received_at) as first_received
     from foreverlink_private.notification_receipt_inbox q
     where q.state='pending' and exists(select 1 from foreverlink_private.delivery_attempts d where d.channel=q.channel and d.provider_reference=q.provider_reference and d.job_id is not null)
     group by q.channel,q.provider_reference order by first_received,q.channel,q.provider_reference limit 20
   loop
     v_result:=public.fl_delivery('notification.replay',null,jsonb_build_object('channel',v_reference_row.channel,'provider_reference',v_reference_row.provider_reference));
     v_replayed:=v_replayed+(v_result->>'replayed')::integer;
     v_rejected:=v_rejected+(v_result->>'rejected')::integer;
     v_references:=v_references+1;
   end loop;
   return jsonb_build_object('replayed',v_replayed,'rejected',v_rejected,'references',v_references,'cleaned',v_cleaned);
 end if;

 if not exists(select 1 from foreverlink_private.delivery_attempts where channel=v_channel and provider_reference=v_reference and job_id is not null) then
   return jsonb_build_object('replayed',0,'rejected',0,'matched',false,'cleaned',v_cleaned);
 end if;
 for i in
   select * from foreverlink_private.notification_receipt_inbox where channel=v_channel and provider_reference=v_reference order by occurred_at,id limit 100
 loop
   begin
     v_result:=public.fl_delivery_before_receipt_inbox('notification.receipt',null,jsonb_build_object(
       'event_id',i.provider_event_id,'channel',i.channel,'provider_reference',i.provider_reference,'event_type',i.event_type,
       'occurred_at',to_char(i.occurred_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"')));
     delete from foreverlink_private.notification_receipt_inbox where id=i.id;
     v_replayed:=v_replayed+1;
   exception when sqlstate 'P0001' then
     -- Keep normalized evidence if unchanged core timing/lifecycle validation
     -- rejects it. Continue with other receipts; do not demote an accepted send.
     update foreverlink_private.notification_receipt_inbox set state='rejected',rejection_code='receipt_not_applicable',last_replayed_at=v_now where id=i.id;
     v_rejected:=v_rejected+1;
   end;
 end loop;
 return jsonb_build_object('replayed',v_replayed,'rejected',v_rejected,'matched',true,'cleaned',v_cleaned);
exception
 when invalid_text_representation or invalid_datetime_format or datetime_field_overflow then raise exception using errcode='P0001',message='Invalid delivery receipt values.';
 when unique_violation then raise exception using errcode='P0001',message='Provider receipt conflicts with an existing record.';
end $$;
revoke all on function public.fl_delivery(text,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.fl_delivery(text,uuid,jsonb) to service_role;
comment on function public.fl_delivery(text,uuid,jsonb) is 'Service-only verified receipt ingress, bounded early-receipt replay and recovery sweep. No destination/order assignment accepted. Existing final receipt semantics remain authoritative.';
