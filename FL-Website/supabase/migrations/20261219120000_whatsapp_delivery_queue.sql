-- Permanent, one-based order numbers by first live purchase capture, India time.
-- The counter row serializes concurrent captures. Retries, extras and extensions
-- cannot advance it. No customer details or gift capabilities belong here.
create table foreverlink_private.paid_order_days (
  order_day date primary key,
  total integer not null check (total > 0)
);
create table foreverlink_private.paid_order_numbers (
  order_id uuid primary key references foreverlink_private.orders(id),
  order_day date not null references foreverlink_private.paid_order_days(order_day),
  day_number integer not null check (day_number > 0),
  unique(order_day, day_number)
);
revoke all on foreverlink_private.paid_order_days, foreverlink_private.paid_order_numbers from public, anon, authenticated, service_role;

create function foreverlink_private.number_paid_order() returns trigger language plpgsql set search_path='' as $$
declare
  day_ist date := (new.paid_at at time zone 'Asia/Kolkata')::date;
  ordinal integer;
begin
  if day_ist is null or new.provider_mode <> 'live' or new.status <> 'captured'
    or new.purpose not in ('purchase','custom_initial') then return new; end if;
  perform 1 from foreverlink_private.orders where id=new.order_id and kind='paid' and payment_mode='live' for update;
  if not found or exists(select 1 from foreverlink_private.paid_order_numbers where order_id=new.order_id) then return new; end if;
  insert into foreverlink_private.paid_order_days as days values(day_ist,1)
    on conflict(order_day) do update set total=days.total+1 returning total into ordinal;
  insert into foreverlink_private.paid_order_numbers values(new.order_id,day_ist,ordinal);
  return new;
end $$;
revoke all on function foreverlink_private.number_paid_order() from public,anon,authenticated,service_role;
create trigger fl_number_paid_order after insert or update of status,paid_at on foreverlink_private.payments
  for each row execute function foreverlink_private.number_paid_order();

-- Include purchases already made today and earlier, including email-only orders.
with captures as (
  select o.id, min(p.paid_at) as paid, (min(p.paid_at) at time zone 'Asia/Kolkata')::date as day_ist
  from foreverlink_private.orders o join foreverlink_private.payments p on p.order_id=o.id
  where o.kind='paid' and o.payment_mode='live' and p.provider_mode='live' and p.status='captured'
    and p.purpose in ('purchase','custom_initial') and p.paid_at is not null group by o.id
), days as (
  insert into foreverlink_private.paid_order_days select day_ist,count(*) from captures group by day_ist returning order_day
)
insert into foreverlink_private.paid_order_numbers
select id,day_ist,row_number() over(partition by day_ist order by paid,id)
from captures join days on order_day=day_ist;

alter table foreverlink_private.jobs
  add column manual_ready_at timestamptz,
  add column manual_link_sent_at timestamptz;
create index fl_whatsapp_work on foreverlink_private.jobs(order_id,created_at desc,id desc)
  where kind='notification.gift_ready' and payload->>'channel'='whatsapp';

-- Use one selector for the buyer's email and the operator's download.
create function foreverlink_private.delivery_card(o foreverlink_private.orders) returns text
language sql stable set search_path='' as $$
  select case when o.kind='paid' and o.source='standard' then case
    when o.product_id='gift_constellation_love' and o.template_key='night-sky-love' then 'cosmic'
    when o.product_id='xxx2' and o.template_key='melody-secret' then 'vinyl'
    when o.product_id='xxx1' and o.template_key='valentine-edition' then 'valentine'
    when o.template_key='our-evening' and o.template_version=2 and exists(
      select 1 from foreverlink_private.products p where p.id=o.product_id and p.slug='our-evening'
        and p.template_key=o.template_key and p.template_version=o.template_version) then 'evening'
  end end;
$$;

-- Bind the task at release, before any alert is attempted. Snapshot the initial
-- not-before time separately so a mail retry cannot postpone manual delivery.
create function foreverlink_private.bind_whatsapp_task() returns trigger language plpgsql set search_path='' as $$
declare o foreverlink_private.orders%rowtype; first_name text;
begin
  if new.delivery_binding->>'delivery_mode' is distinct from 'manual_whatsapp'
     or new.delivery_binding?'message_template' then return new; end if;
  select * into o from foreverlink_private.orders where id=new.order_id;
  if o.kind<>'paid' or o.source<>'standard' or o.payment_mode<>'live'
     or o.content_cleanup_started_at is not null or o.content_deleted_at is not null then return new; end if;
  select nullif(split_part(btrim(regexp_replace(display_name,'[[:space:][:cntrl:]]+',' ','g')),' ',1),'')
    into first_name from public.profiles where id=o.purchaser_id;
  new.delivery_binding:=new.delivery_binding||jsonb_build_object('message_template',jsonb_strip_nulls(jsonb_build_object(
    'version','manual-whatsapp-v3','purchaser_first_name',first_name,'qr_template',foreverlink_private.delivery_card(o))));
  new.manual_ready_at:=greatest(new.created_at,new.available_at);
  return new;
end $$;
revoke all on function foreverlink_private.delivery_card(foreverlink_private.orders),foreverlink_private.bind_whatsapp_task()
  from public,anon,authenticated,service_role;
-- Fires after fl_bind_delivery_job and fl_schedule_gift_delivery_window.
create trigger fl_whatsapp_task before insert on foreverlink_private.jobs
  for each row when (new.kind='notification.gift_ready') execute function foreverlink_private.bind_whatsapp_task();
-- Adopt outstanding unprepared jobs only. Never change an existing provider payload.
create trigger fl_whatsapp_backfill before update of manual_ready_at on foreverlink_private.jobs
  for each row execute function foreverlink_private.bind_whatsapp_task();
update foreverlink_private.jobs j set manual_ready_at=null
where j.delivery_binding->>'delivery_mode'='manual_whatsapp' and not (j.delivery_binding?'message_template')
  and j.status in ('pending','failed','awaiting_configuration') and j.manual_sent_at is null
  and not exists(select 1 from foreverlink_private.delivery_attempts where job_id=j.id);
drop trigger fl_whatsapp_backfill on foreverlink_private.jobs;

create function pg_temp.whatsapp_patch(target regprocedure, before_text text, after_text text)
returns void language plpgsql as $$
declare definition text:=pg_get_functiondef(target);
begin
  if before_text is null or length(before_text)=0 or length(definition)-length(replace(definition,before_text,''))<>length(before_text) then
    raise exception 'Unexpected WhatsApp queue patch target %',target;
  end if;
  execute replace(definition,before_text,after_text);
end $$;

do $migration$
declare
  target regprocedure:='public.fl_production_before_delivery_controls(text,uuid,jsonb)'::regprocedure;
  selector text;
begin
  selector:=substring(pg_get_functiondef(target) from 'select card into v_qr_template from .*?then v_qr_template:=''evening''; end if;');
  -- On stacks with the fast worker tick, wake a WhatsApp-only order too.
  if to_regprocedure('foreverlink_private.invoke_due_gift_worker()') is not null then
    perform pg_temp.whatsapp_patch('foreverlink_private.invoke_due_gift_worker()',
      $old$j.payload->>'channel'='email'$old$,
      $new$(j.payload->>'channel'='email' or j.manual_ready_at is not null)$new$);
  end if;
  perform pg_temp.whatsapp_patch(target,selector,'v_qr_template:=foreverlink_private.delivery_card(o);');
  -- The alert never needs to read a Vault secret or return buyer data. Keep the
  -- existing lease, settlement, revision, dispatch fence and receipt machinery.
  perform pg_temp.whatsapp_patch(target,
    $old$v_template:=coalesce(j.delivery_binding->'message_template',p_payload->'_message_template');$old$,
    $new$if j.delivery_binding#>>'{message_template,version}'='manual-whatsapp-v3' then
      if j.manual_sent_at is not null then
        update foreverlink_private.jobs set status='succeeded',finished_at=v_now,lease_token=null,lease_until=null,last_error=null where id=j.id;
        return jsonb_build_object('skip',true);
      end if;
      insert into foreverlink_private.delivery_attempts(order_id,channel,purpose,status,destination_snapshot,job_id,attempt_number)
        values(o.id,'email',j.kind,'prepared',jsonb_build_object('destination',j.delivery_binding->>'operator_email'),j.id,j.attempts)
        on conflict(job_id,attempt_number) where job_id is not null do nothing;
      select id into v_id from foreverlink_private.delivery_attempts where job_id=j.id and attempt_number=j.attempts;
      return jsonb_build_object('delivery_attempt_id',v_id,'idempotency_key','fl-job-'||j.id,'delivery',
        jsonb_build_object('channel','email','destination',j.delivery_binding->>'operator_email','job_id',j.id,
          'purpose',j.kind,'order_reference',o.reference,'gift_title',o.product_title,'ready_at',j.manual_ready_at,
          'message_template',jsonb_build_object('version','manual-whatsapp-v3'))
        ||coalesce((select jsonb_build_object('order_day',n.order_day,'day_number',n.day_number)
          from foreverlink_private.paid_order_numbers n where n.order_id=o.id),'{}'::jsonb));
     end if;
     v_template:=coalesce(j.delivery_binding->'message_template',p_payload->'_message_template');$new$);
  -- Serialize against both resend paths, including the customer's contact form.
  perform pg_temp.whatsapp_patch(target,
    $old$if o.released_at is not null then
   -- Read the clock$old$,
    $new$if o.released_at is not null and exists(
     select 1 from foreverlink_private.jobs pending where pending.order_id=o.id
       and pending.delivery_binding#>>'{message_template,version}'='manual-whatsapp-v3'
       and (pending.delivery_binding->>'revision')::integer=o.delivery_revision and pending.manual_sent_at is null
       and ((p_action='delivery.resend' and p_payload->>'channel'='whatsapp') or
            (p_action='delivery.update' and p_payload#>>'{delivery,whatsapp}'=pending.delivery_binding->>'destination'))
   ) then raise exception using errcode='P0001',message='WhatsApp delivery is awaiting manual sending.'; end if;
  if o.released_at is not null then
   -- Read the clock$new$);
end $migration$;

do $migration$
declare target regprocedure:='foreverlink_private.admin_whatsapp_task(uuid,jsonb)'::regprocedure;
begin
  perform pg_temp.whatsapp_patch(target,
    $old$or j.delivery_binding#>>'{message_template,version}' is distinct from 'manual-whatsapp-v2'$old$,
    $new$or coalesce(j.delivery_binding#>>'{message_template,version}','') not in ('manual-whatsapp-v2','manual-whatsapp-v3')$new$);
  perform pg_temp.whatsapp_patch(target,
    $old$elsif j.status='succeeded' and exists($old$,
    $new$elsif j.manual_ready_at is not null then
  task_status:=case when j.manual_ready_at<=clock_timestamp() then 'ready' else 'pending' end;
 elsif j.status='succeeded' and exists($new$);
  perform pg_temp.whatsapp_patch(target,
    $old$'can_download_qr',task_status='ready' and j.delivery_binding#>>'{message_template,qr_template}'='evening',$old$,
    $new$'can_download_qr',task_status='ready' and j.delivery_binding#>>'{message_template,qr_template}' in ('cosmic','vinyl','valentine','evening'),
  'link_sent_at',j.manual_link_sent_at,$new$);
  perform pg_temp.whatsapp_patch(target,
    $old$if j.delivery_binding#>>'{message_template,qr_template}' is distinct from 'evening' then$old$,
    $new$if (task->>'can_download_qr')::boolean is not true then$new$);
  perform pg_temp.whatsapp_patch(target,
    $old$'qr_template','evening','gift_url'$old$,
    $new$'qr_template',j.delivery_binding#>>'{message_template,qr_template}','gift_url'$new$);
  perform pg_temp.whatsapp_patch(target,
    $old$return task||jsonb_build_object('gift_url',gift_url);$old$,
    $new$if j.manual_link_sent_at is not null then
  raise exception using errcode='P0001',message='The gift link was already sent. Finish the QR card in the same chat.';
 end if;
 return task||jsonb_build_object('gift_url',gift_url);$new$);

  target:='public.fl_production_before_guest_journey(text,uuid,jsonb)'::regprocedure;
  perform pg_temp.whatsapp_patch(target,
    $old$if p_action='admin.delivery.mark_sent' then$old$,
    $new$if p_action in ('admin.delivery.mark_sent','admin.delivery.link_sent') then$new$);
  perform pg_temp.whatsapp_patch(target,
    $old$if j.status<>'succeeded' or not exists(select 1 from foreverlink_private.delivery_attempts where job_id=j.id and channel='email' and accepted_at is not null) then$old$,
    $new$if j.manual_ready_at is null and (j.status<>'succeeded' or not exists(select 1 from foreverlink_private.delivery_attempts where job_id=j.id and channel='email' and accepted_at is not null)) then$new$);
  perform pg_temp.whatsapp_patch(target,
    $old$if j.delivery_binding#>>'{message_template,version}'='manual-whatsapp-v2' then$old$,
    $new$if j.manual_ready_at is not null or j.delivery_binding#>>'{message_template,version}'='manual-whatsapp-v2' then$new$);
  perform pg_temp.whatsapp_patch(target,
    $old$update foreverlink_private.jobs set manual_sent_at=v_now,manual_sent_by=p_actor where id=j.id;$old$,
    $new$if p_action='admin.delivery.link_sent' then
   if (foreverlink_private.admin_whatsapp_task(p_actor,jsonb_build_object('job_id',j.id,'intent','review'))->>'can_download_qr')::boolean is not true then
    raise exception using errcode='P0001',message='This task has no QR card.';
   end if;
   if j.manual_link_sent_at is null then
    update foreverlink_private.jobs set manual_link_sent_at=v_now where id=j.id;
    insert into foreverlink_private.admin_activity(actor_id,action,target_id,details)
      values(p_actor,p_action,j.id::text,jsonb_build_object('order_id',o.id,'revision',o.delivery_revision));
   end if;
   return jsonb_build_object('link_sent',true);
  end if;
  update foreverlink_private.jobs set manual_sent_at=v_now,manual_sent_by=p_actor where id=j.id;$new$);

  perform pg_temp.whatsapp_patch('foreverlink_private.order_projection_before_resend_limits(foreverlink_private.orders,uuid,boolean,boolean)',
    $old$when j.manual_sent_at is not null then 'manually_sent'$old$,
    $new$when j.manual_sent_at is not null then 'manually_sent'
  when j.manual_ready_at is not null then case when j.manual_ready_at<=now() then 'awaiting_manual_delivery' else 'queued' end$new$);
  perform pg_temp.whatsapp_patch('public.fl_operations(text,uuid,jsonb)',
    $old$'whatsapp_task',coalesce(j.delivery_binding#>>'{message_template,version}'='manual-whatsapp-v2',false),$old$,
    $new$'whatsapp_task',coalesce(j.delivery_binding#>>'{message_template,version}' in ('manual-whatsapp-v2','manual-whatsapp-v3'),false),$new$);
end $migration$;

-- Never use the limited background job feed as the task list. A failed alert
-- remains actionable. Superseded contacts, expired gifts and cancelled work
-- cannot be opened. History is kept separately, including earlier resends.
create function foreverlink_private.whatsapp_queue(actor uuid, payload jsonb) returns jsonb
language plpgsql stable set search_path='' as $$
declare
  day_ist date:=(now() at time zone 'Asia/Kolkata')::date;
  result jsonb;
begin
  if not exists(select 1 from foreverlink_private.admin_users a join auth.users u on u.id=a.user_id
    where a.user_id=actor and a.enabled and u.email_confirmed_at is not null and u.email is not null and not coalesce(u.is_anonymous,false))
  then raise exception using errcode='P0001',message='Administrator access is required.'; end if;
  with current_jobs as (
    select distinct on(j.order_id) j.id,j.order_id,j.manual_sent_at,j.manual_link_sent_at,j.manual_ready_at,
      j.status,j.created_at,j.delivery_binding,o.reference,o.product_title,o.operational_delivery->>'whatsapp' as phone,
      case when j.manual_sent_at is null then foreverlink_private.gift_viewable(o) else false end as active
    from foreverlink_private.jobs j join foreverlink_private.orders o on o.id=j.order_id
    where j.kind='notification.gift_ready' and j.payload->>'channel'='whatsapp'
      and (j.delivery_binding->>'revision')::integer=o.delivery_revision
      and j.delivery_binding->>'delivery_mode'='manual_whatsapp'
      and o.expires_at>now() and o.content_cleanup_started_at is null and o.content_deleted_at is null
      and o.status not in ('CANCELLED','CANCELLATION_PENDING')
    order by j.order_id,j.created_at desc,j.id desc
  ), waiting as (
    select j.*,coalesce(j.manual_ready_at,j.created_at) as ready_at,
      (j.manual_ready_at is null and (j.status<>'succeeded' or
        j.delivery_binding#>>'{message_template,version}' is distinct from 'manual-whatsapp-v2'
        or not exists(select 1 from foreverlink_private.delivery_attempts d
           where d.job_id=j.id and d.accepted_at is not null and d.failed_at is null))) as legacy,
      (j.status='failed' or exists(select 1 from foreverlink_private.delivery_attempts d
        where d.job_id=j.id and (d.failed_at is not null or d.status='uncertain')
        and d.attempt_number=(select max(a.attempt_number) from foreverlink_private.delivery_attempts a where a.job_id=j.id))) as alert_failed
    from current_jobs j where j.active and j.manual_sent_at is null and j.phone=j.delivery_binding->>'destination'
      and coalesce(j.manual_ready_at,j.created_at)<=now()
  )
  select jsonb_build_object('pending_count',count(*),
    'pending',coalesce(jsonb_agg(jsonb_build_object(
      'id',j.id,'order_reference',j.reference,'gift_title',j.product_title,
      'purchaser_first_name',j.delivery_binding#>>'{message_template,purchaser_first_name}',
      'ready_at',j.ready_at,'link_sent_at',j.manual_link_sent_at,'legacy',j.legacy,'alert_failed',j.alert_failed
    ) order by j.ready_at,j.id) filter(where payload->>'summary' is distinct from 'true'),'[]'::jsonb))
    into result from waiting j;
  if payload->>'summary'='true' then return result; end if;
  return result||jsonb_build_object('server_now',now(),'paid_today',coalesce((
    select total from foreverlink_private.paid_order_days where order_day=day_ist),0),
    'sent_today',(select count(*) from foreverlink_private.jobs where manual_sent_at>=day_ist::timestamp at time zone 'Asia/Kolkata'
      and manual_sent_at<(day_ist+1)::timestamp at time zone 'Asia/Kolkata'),
    'sent',coalesce((select jsonb_agg(s order by s.manual_sent_at desc,s.id desc) from (
      select j.id,j.manual_sent_at,o.reference as order_reference,o.product_title as gift_title
      from foreverlink_private.jobs j join foreverlink_private.orders o on o.id=j.order_id
      where j.manual_sent_at is not null order by j.manual_sent_at desc,j.id desc limit 100
    ) s),'[]'::jsonb));
end $$;
revoke all on function foreverlink_private.whatsapp_queue(uuid,jsonb) from public,anon,authenticated,service_role;
create index fl_whatsapp_history on foreverlink_private.jobs(manual_sent_at desc,id desc) where manual_sent_at is not null;

-- Enforce email-only for new free claims and corrections, including resumed drafts.
-- Legacy releases keep their existing audit records and original task bindings.
alter function public.fl_production(text,uuid,jsonb) rename to fl_production_before_whatsapp_queue;
revoke all on function public.fl_production_before_whatsapp_queue(text,uuid,jsonb) from public,anon,authenticated,service_role;
create function public.fl_production(p_action text,p_actor uuid default null,p_payload jsonb default '{}')
returns jsonb language plpgsql security definer set search_path='' as $$
begin
  if p_action='admin.delivery.whatsapp_queue' then
    return foreverlink_private.whatsapp_queue(p_actor,p_payload);
  end if;
  if (p_action='orders.draft' and p_payload#>>'{delivery,whatsapp}' is not null and exists(
      select 1 from foreverlink_private.products where id=p_payload->>'product_id' and price_minor=0))
    or (p_action in ('checkout.delivery','delivery.update','delivery.resend','personalizations.lock') and exists(
      select 1 from foreverlink_private.orders o where o.id=(p_payload->>'order_id')::uuid
        and o.kind='free' and o.source='standard' and o.current_owner_id=p_actor
        and (p_payload#>>'{delivery,whatsapp}' is not null or p_payload->>'channel'='whatsapp'
          or (p_action='personalizations.lock' and o.fulfilment_status='draft' and o.operational_delivery?'whatsapp'))))
  then raise exception using errcode='P0001',message='Free gifts use email delivery. Choose an email address to continue.'; end if;
  return public.fl_production_before_whatsapp_queue(p_action,p_actor,p_payload);
end $$;
revoke all on function public.fl_production(text,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.fl_production(text,uuid,jsonb) to service_role;
