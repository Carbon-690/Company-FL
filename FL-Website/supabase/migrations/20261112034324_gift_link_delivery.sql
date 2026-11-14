-- Gift availability is an authorized release fact; provider acceptance is separate.
-- Capabilities remain hash + Vault only, never a queue payload or order projection.
alter table foreverlink_private.orders add column delivery_revision integer not null default 1 check(delivery_revision>0);
alter table foreverlink_private.jobs add column delivery_binding jsonb;
create table foreverlink_private.delivery_revisions (
 order_id uuid not null references foreverlink_private.orders(id) on delete cascade,
 revision integer not null check(revision>0), contacts jsonb not null check(jsonb_typeof(contacts)='object'),
 actor_id uuid references auth.users(id) on delete set null, request_key text, action text not null,
 channel text, created_at timestamptz not null default clock_timestamp(),
 primary key(order_id,revision), unique(order_id,request_key)
);
create table foreverlink_private.delivery_requests (
 order_id uuid not null references foreverlink_private.orders(id) on delete cascade,
 request_key text not null, action text not null, facts jsonb not null,
 revision integer not null, created_at timestamptz not null default clock_timestamp(), primary key(order_id,request_key)
);
create table foreverlink_private.delivery_consents (
 order_id uuid not null references foreverlink_private.orders(id) on delete cascade,
 revision integer not null, phone text not null, evidence text not null check(char_length(evidence) between 10 and 2000),
 recorded_by uuid not null references auth.users(id), recorded_at timestamptz not null default clock_timestamp(),
 primary key(order_id,revision,phone)
);
create table foreverlink_private.delivery_reconciliations (
 id uuid primary key default gen_random_uuid(), job_id uuid not null references foreverlink_private.jobs(id),
 outcome text not null check(outcome in ('accepted','not_sent')), evidence text not null check(char_length(evidence) between 10 and 2000),
 recorded_by uuid not null references auth.users(id), recorded_at timestamptz not null default clock_timestamp()
);
alter table foreverlink_private.delivery_revisions enable row level security;
alter table foreverlink_private.delivery_requests enable row level security;
alter table foreverlink_private.delivery_consents enable row level security;
alter table foreverlink_private.delivery_reconciliations enable row level security;
revoke all on foreverlink_private.delivery_revisions,foreverlink_private.delivery_requests,foreverlink_private.delivery_consents,foreverlink_private.delivery_reconciliations from public,anon,authenticated,service_role;
insert into foreverlink_private.delivery_revisions(order_id,revision,contacts,action)
select id,1,operational_delivery,'initial' from foreverlink_private.orders;

create function foreverlink_private.record_initial_delivery() returns trigger language plpgsql set search_path='' as $$
begin
 insert into foreverlink_private.delivery_revisions(order_id,revision,contacts,actor_id,action) values(new.id,1,new.operational_delivery,new.current_owner_id,'initial');
 return new;
end $$;
create trigger fl_initial_delivery after insert on foreverlink_private.orders for each row execute function foreverlink_private.record_initial_delivery();

create or replace function foreverlink_private.gift_viewable(p foreverlink_private.orders) returns boolean language sql stable set search_path='' as $$
 select p.payment_mode='live' and p.released_at is not null and p.expires_at>now() and p.content_deleted_at is null and p.content_cleanup_started_at is null
 and p.status not in ('CANCELLED','CANCELLATION_PENDING')
 and (p.kind<>'paid' or exists(select 1 from foreverlink_private.payments pay where pay.order_id=p.id and pay.status='captured' and pay.provider_mode='live' and pay.provider_payment_id is not null and pay.amount_minor=p.amount_minor and pay.currency=p.currency))
 and exists(select 1 from foreverlink_private.artifacts a where a.order_id=p.id and a.deleted_at is null and a.released_at is not null
   and (a.delivery_mode='private_generated' or exists(select 1 from foreverlink_private.template_releases r where r.template_key=p.template_key and r.template_version=p.template_version and r.release_identity=a.template_release_identity and r.enabled)));
$$;

create function foreverlink_private.delivery_opted_in(p_order uuid,p_revision integer,p_phone text) returns boolean language sql stable set search_path='' as $$
 select exists(select 1 from foreverlink_private.delivery_consents where order_id=p_order and revision=p_revision and phone=p_phone);
$$;

-- Snapshot initial jobs at release (and every explicit resend), before any network I/O.
-- Template identity is filled exactly once by the internal worker at first preparation.
create function foreverlink_private.bind_delivery_job() returns trigger language plpgsql set search_path='' as $$
declare o foreverlink_private.orders%rowtype; a foreverlink_private.artifacts%rowtype; ch text; dest text;
begin
 if new.kind not in ('notification.gift_ready','notification.payment_confirmed') then return new; end if;
 select * into o from foreverlink_private.orders where id=new.order_id;
 ch:=coalesce(new.payload->>'channel',case when new.kind='notification.payment_confirmed' then 'email' end);
 if new.kind='notification.payment_confirmed' then
  ch:='email'; select email into dest from auth.users where id=o.purchaser_id and email_confirmed_at is not null and not coalesce(is_anonymous,false);
 else
  dest:=o.operational_delivery->>ch;
 end if;
 select * into a from foreverlink_private.artifacts where order_id=o.id;
 new.payload:=new.payload||jsonb_build_object('channel',ch);
 new.delivery_binding:=jsonb_build_object('revision',o.delivery_revision,'destination',dest,'artifact_id',a.id,'template_key',o.template_key,'template_version',o.template_version,'release_identity',a.template_release_identity);
 if new.kind='notification.gift_ready' and ch='whatsapp' and not foreverlink_private.delivery_opted_in(o.id,o.delivery_revision,dest) and new.status='pending' then
  new.status:='awaiting_configuration'; new.last_error:='Recipient WhatsApp opt-in is required.';
 end if;
 return new;
end $$;
create trigger fl_bind_delivery_job before insert on foreverlink_private.jobs for each row execute function foreverlink_private.bind_delivery_job();

-- Backfill preserves the earliest attempt destination, including historical sends.
update foreverlink_private.jobs j set delivery_binding=jsonb_build_object(
 'revision',o.delivery_revision,'destination',case when j.kind='notification.payment_confirmed' then (select email from auth.users where id=o.purchaser_id) else coalesce((select d.destination_snapshot->>'destination' from foreverlink_private.delivery_attempts d where d.job_id=j.id order by d.attempt_number,d.created_at limit 1),o.operational_delivery->>(j.payload->>'channel')) end,
 'artifact_id',a.id,'template_key',o.template_key,'template_version',o.template_version,'release_identity',a.template_release_identity),
 payload=case when j.kind='notification.payment_confirmed' then j.payload||'{"channel":"email"}'::jsonb else j.payload end
from foreverlink_private.orders o left join foreverlink_private.artifacts a on a.order_id=o.id
where j.order_id=o.id and j.kind in ('notification.gift_ready','notification.payment_confirmed');

create function foreverlink_private.guard_delivery_binding() returns trigger language plpgsql set search_path='' as $$
begin
 -- The existing irreversible cleanup fence may erase contact PII, retaining
 -- artifact/template/revision identities and provider receipt audit facts.
 if old.delivery_binding is not null and new.delivery_binding=old.delivery_binding-'destination'
   and new.order_id is not distinct from old.order_id and new.kind is not distinct from old.kind and new.payload is not distinct from old.payload
   and exists(select 1 from foreverlink_private.orders where id=old.order_id and (content_cleanup_started_at is not null or content_deleted_at is not null)) then return new; end if;
 if old.delivery_binding is not null and ((new.delivery_binding-'message_template') is distinct from (old.delivery_binding-'message_template') or (old.delivery_binding?'message_template' and new.delivery_binding->'message_template' is distinct from old.delivery_binding->'message_template') or new.order_id is distinct from old.order_id or new.kind is distinct from old.kind or new.payload->>'channel' is distinct from old.payload->>'channel') then
  raise exception using errcode='P0001',message='Logical delivery facts cannot change.';
 end if;
 return new;
end $$;
create trigger fl_delivery_binding_immutable before update on foreverlink_private.jobs for each row execute function foreverlink_private.guard_delivery_binding();

create function foreverlink_private.mask_delivery(p_channel text,p_destination text) returns text language sql immutable set search_path='' as $$
 select case when nullif(p_destination,'') is null then null when p_channel='email' then left(split_part(p_destination,'@',1),1)||'***@'||split_part(p_destination,'@',2) else '***'||right(p_destination,4) end;
$$;

alter function foreverlink_private.order_projection(foreverlink_private.orders,uuid,boolean,boolean) rename to order_projection_before_delivery;
create function foreverlink_private.order_projection(p foreverlink_private.orders,actor uuid,is_admin boolean default false,checkout_access boolean default false) returns jsonb language sql stable set search_path='' as $$
 select foreverlink_private.order_projection_before_delivery(p,actor,is_admin,checkout_access)
 ||case when is_admin or p.current_owner_id=actor then jsonb_build_object('delivery_revision',p.delivery_revision,'delivery',p.operational_delivery,'delivery_status',coalesce((
 select jsonb_agg(jsonb_build_object('channel',c.channel,'status',case
   when d.delivered_at is not null then 'delivered'
   when d.status in ('sending','uncertain') then case when d.status='sending' and (j.lease_until is null or j.lease_until<=now()) then 'uncertain' else d.status end
   when d.failed_at is not null then 'failed' when d.accepted_at is not null then 'accepted'
   when not foreverlink_private.gift_viewable(p) and p.released_at is not null then 'cancelled'
   when c.channel='whatsapp' and not foreverlink_private.delivery_opted_in(p.id,p.delivery_revision,p.operational_delivery->>c.channel) then 'blocked_opt_in'
   when j.status='failed' then 'failed' when d.status='prepared' then 'prepared' else 'queued' end,
   'destination_masked',foreverlink_private.mask_delivery(c.channel,coalesce(j.delivery_binding->>'destination',p.operational_delivery->>c.channel)),
   'job_id',j.id,'accepted_at',d.accepted_at,'delivered_at',d.delivered_at,'failed_at',d.failed_at) order by c.channel)
 from jsonb_object_keys(p.operational_delivery) c(channel)
 left join lateral(select * from foreverlink_private.jobs j where j.order_id=p.id and j.kind='notification.gift_ready' and j.payload->>'channel'=c.channel and (j.delivery_binding->>'revision')::integer=p.delivery_revision order by j.created_at desc,j.id desc limit 1) j on true
 left join lateral(select * from foreverlink_private.delivery_attempts d where d.job_id=j.id order by d.attempt_number desc,d.created_at desc limit 1) d on true
 where c.channel in ('email','whatsapp') and nullif(p.operational_delivery->>c.channel,'') is not null),'[]'::jsonb)) else '{}'::jsonb end;
$$;

-- Wrap rather than duplicate the effective lifecycle (including payment/test guards).
alter function public.fl_production(text,uuid,jsonb) rename to fl_production_before_gift_delivery;
revoke all on function public.fl_production_before_gift_delivery(text,uuid,jsonb) from public,anon,authenticated,service_role;
create function public.fl_production(p_action text,p_actor uuid default null,p_payload jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
declare o foreverlink_private.orders%rowtype; j foreverlink_private.jobs%rowtype; a foreverlink_private.artifacts%rowtype;
 r foreverlink_private.template_releases%rowtype; d foreverlink_private.delivery_attempts%rowtype; req foreverlink_private.delivery_requests%rowtype;
 v_now timestamptz:=clock_timestamp(); v_channel text; v_destination text; v_token text; v_template jsonb; v_delivery jsonb; v_facts jsonb; v_key text; v_revision integer; v_accepted timestamptz; v_result jsonb; v_admin boolean; v_id uuid;
begin
 if p_action is null or jsonb_typeof(p_payload) is distinct from 'object' then raise exception using errcode='P0001',message='Invalid delivery request.'; end if;
 if p_action in ('delivery.update','delivery.resend','admin.delivery.consent','admin.delivery.reconcile') then
  if p_actor is null or not exists(select 1 from auth.users where id=p_actor and email is not null and email_confirmed_at is not null and not coalesce(is_anonymous,false)) then raise exception using errcode='P0001',message='A verified account is required.'; end if;
  select exists(select 1 from foreverlink_private.admin_users where user_id=p_actor and enabled) into v_admin;
  if p_action like 'admin.%' and not v_admin then raise exception using errcode='P0001',message='Administrator access is required.'; end if;
  if p_action='admin.delivery.reconcile' then
   select * into j from foreverlink_private.jobs where id=(p_payload->>'job_id')::uuid for update;
   if not found or j.kind<>'notification.gift_ready' then raise exception using errcode='P0001',message='Gift delivery job not found.'; end if;
   select * into o from foreverlink_private.orders where id=j.order_id for update;
   if char_length(btrim(coalesce(p_payload->>'evidence',''))) not between 10 and 2000 then raise exception using errcode='P0001',message='Verified provider evidence is required.'; end if;
   select * into d from foreverlink_private.delivery_attempts where job_id=j.id and status in ('sending','uncertain') order by attempt_number desc limit 1 for update;
   if not found or (j.status='running' and j.lease_until>v_now) then raise exception using errcode='P0001',message='Reconciliation requires an ambiguous send without a live worker lease.'; end if;
   if p_payload->>'outcome'='accepted' then
    v_accepted:=(p_payload->>'accepted_at')::timestamptz;
    if char_length(btrim(coalesce(p_payload->>'provider_reference',''))) not between 1 and 300 or v_accepted is null or not isfinite(v_accepted) or v_accepted<d.created_at or v_accepted>v_now+interval '1 minute' then raise exception using errcode='P0001',message='Valid provider reference and acceptance time are required.'; end if;
    update foreverlink_private.delivery_attempts set status='accepted',provider_reference=p_payload->>'provider_reference',accepted_at=v_accepted where id=d.id;
    update foreverlink_private.jobs set status='succeeded',finished_at=v_now,lease_token=null,lease_until=null,last_error=null where id=j.id;
    update foreverlink_private.free_reservations set status='consumed',consumed_at=coalesce(consumed_at,v_accepted) where order_id=o.id and status='reserved';
   elsif p_payload->>'outcome'='not_sent' then
    update foreverlink_private.delivery_attempts set status='failed',failed_at=v_now where id=d.id;
    update foreverlink_private.jobs set status='failed',finished_at=v_now,lease_token=null,lease_until=null,last_error='Provider evidence confirms this attempt was not sent.' where id=j.id;
   else raise exception using errcode='P0001',message='A reconciliation outcome is required.';
   end if;
   insert into foreverlink_private.delivery_reconciliations(job_id,outcome,evidence,recorded_by) values(j.id,p_payload->>'outcome',btrim(p_payload->>'evidence'),p_actor);
   insert into foreverlink_private.admin_activity(actor_id,action,target_id,details) values(p_actor,p_action,j.id::text,jsonb_build_object('outcome',p_payload->>'outcome'));
   return jsonb_build_object('reconciled',true,'channel',d.channel,'order',foreverlink_private.order_projection(o,p_actor,true));
  end if;
  -- Same job -> order lock order as dispatch and receipt processing.
  perform 1 from foreverlink_private.jobs where order_id=(p_payload->>'order_id')::uuid and kind='notification.gift_ready' order by id for update;
  select * into o from foreverlink_private.orders where id=(p_payload->>'order_id')::uuid for update;
  if not found or o.source<>'standard' or (p_action not like 'admin.%' and o.current_owner_id is distinct from p_actor) then raise exception using errcode='P0001',message='Order not found or access denied.'; end if;
  if p_action='admin.delivery.consent' then
   v_destination:=o.operational_delivery->>'whatsapp';
   if v_destination is null or v_destination !~ '^\+[1-9][0-9]{7,14}$' or char_length(btrim(coalesce(p_payload->>'evidence',''))) not between 10 and 2000 then raise exception using errcode='P0001',message='A current WhatsApp number and verified recipient opt-in evidence are required.'; end if;
   insert into foreverlink_private.delivery_consents(order_id,revision,phone,evidence,recorded_by) values(o.id,o.delivery_revision,v_destination,btrim(p_payload->>'evidence'),p_actor) on conflict do nothing;
   update foreverlink_private.jobs set status='pending',available_at=v_now,last_error=null where order_id=o.id and kind='notification.gift_ready' and payload->>'channel'='whatsapp' and delivery_binding->>'destination'=v_destination and (delivery_binding->>'revision')::integer=o.delivery_revision and status='awaiting_configuration';
   insert into foreverlink_private.admin_activity(actor_id,action,target_id,details) values(p_actor,p_action,o.id::text,jsonb_build_object('revision',o.delivery_revision,'destination_masked',foreverlink_private.mask_delivery('whatsapp',v_destination)));
   return jsonb_build_object('recorded',true,'order',foreverlink_private.order_projection(o,p_actor,true));
  end if;
  v_key:=p_payload->>'request_key';
  if char_length(coalesce(v_key,'')) not between 8 and 128 then raise exception using errcode='P0001',message='A valid request key is required.'; end if;
  v_facts:=case when p_action='delivery.update' then jsonb_build_object('delivery',p_payload->'delivery') else jsonb_build_object('channel',p_payload->>'channel') end;
  select * into req from foreverlink_private.delivery_requests where order_id=o.id and request_key=v_key;
  if found then
   if req.action is distinct from p_action or req.facts is distinct from v_facts then raise exception using errcode='P0001',message='Request key already used for another delivery operation.'; end if;
   return jsonb_build_object('queued',true,'duplicate',true,'order',foreverlink_private.order_projection(o,p_actor));
  end if;
  if o.payment_mode<>'live' or o.content_deleted_at is not null or o.content_cleanup_started_at is not null or o.status in ('CANCELLED','CANCELLATION_PENDING') or (o.released_at is not null and not foreverlink_private.gift_viewable(o)) then raise exception using errcode='P0001',message='This gift is unavailable for delivery.'; end if;
  if exists(select 1 from foreverlink_private.delivery_attempts where order_id=o.id and purpose='notification.gift_ready' and status in ('sending','uncertain')) then raise exception using errcode='P0001',message='An ambiguous delivery requires provider reconciliation before another send.'; end if;
  if (select count(*) from foreverlink_private.delivery_requests where order_id=o.id and created_at>v_now-interval '24 hours')>=10 or (select count(*) from foreverlink_private.delivery_requests where order_id=o.id)>=100 then raise exception using errcode='P0001',message='Delivery request limit reached. Contact support.'; end if;
  if p_action='delivery.update' then
   v_delivery:=p_payload->'delivery';
   if jsonb_typeof(v_delivery) is distinct from 'object' or v_delivery-array['email','whatsapp']<>'{}'::jsonb or (nullif(v_delivery->>'email','') is null and nullif(v_delivery->>'whatsapp','') is null)
    or (v_delivery?'email' and (jsonb_typeof(v_delivery->'email') is distinct from 'string' or char_length(v_delivery->>'email')>254 or v_delivery->>'email' !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'))
    or (v_delivery?'whatsapp' and (jsonb_typeof(v_delivery->'whatsapp') is distinct from 'string' or v_delivery->>'whatsapp' !~ '^\+[1-9][0-9]{7,14}$')) then raise exception using errcode='P0001',message='Enter valid delivery contacts.'; end if;
   v_revision:=o.delivery_revision+1;
   insert into foreverlink_private.delivery_revisions(order_id,revision,contacts,actor_id,request_key,action) values(o.id,v_revision,v_delivery,p_actor,v_key,p_action);
   update foreverlink_private.orders set operational_delivery=v_delivery,delivery_revision=v_revision where id=o.id returning * into o;
   -- Accepted sends stay immutable. Only definitely unsent work is superseded.
   update foreverlink_private.jobs j2 set status='failed',lease_token=null,lease_until=null,finished_at=v_now,last_error='Superseded by explicit delivery contact revision.' where j2.order_id=o.id and j2.kind='notification.gift_ready' and j2.status in ('pending','running','awaiting_configuration') and not exists(select 1 from foreverlink_private.delivery_attempts where job_id=j2.id and (provider_reference is not null or status in ('sending','uncertain','accepted','delivered')));
   if o.released_at is not null then
    insert into foreverlink_private.jobs(kind,order_id,dedupe_key,payload) select 'notification.gift_ready',o.id,'gift-delivery:'||o.id||':revision:'||v_revision||':'||ch,jsonb_build_object('channel',ch) from jsonb_object_keys(v_delivery) ch;
   end if;
  else
   v_channel:=p_payload->>'channel'; v_revision:=o.delivery_revision;
   if v_channel is null or v_channel not in ('email','whatsapp') or nullif(o.operational_delivery->>v_channel,'') is null or not foreverlink_private.gift_viewable(o) then raise exception using errcode='P0001',message='An active gift and selected delivery channel are required.'; end if;
   if exists(select 1 from foreverlink_private.jobs where order_id=o.id and kind='notification.gift_ready' and payload->>'channel'=v_channel and status in ('pending','running','awaiting_configuration')) then raise exception using errcode='P0001',message='This channel already has pending delivery work.'; end if;
   insert into foreverlink_private.jobs(kind,order_id,dedupe_key,payload) values('notification.gift_ready',o.id,'gift-resend:'||o.id||':'||v_key,jsonb_build_object('channel',v_channel));
  end if;
  insert into foreverlink_private.delivery_requests(order_id,request_key,action,facts,revision) values(o.id,v_key,p_action,v_facts,v_revision);
  insert into foreverlink_private.admin_activity(actor_id,action,target_id,details) values(p_actor,p_action,o.id::text,jsonb_build_object('revision',v_revision));
  return jsonb_build_object('queued',o.released_at is not null,'order',foreverlink_private.order_projection(o,p_actor));
 end if;

 if p_action='admin.jobs.retry' then
  if p_actor is null or not exists(select 1 from foreverlink_private.admin_users au join auth.users u on u.id=au.user_id where au.user_id=p_actor and au.enabled and u.email is not null and u.email_confirmed_at is not null and not coalesce(u.is_anonymous,false)) then raise exception using errcode='P0001',message='Administrator access is required.'; end if;
  select * into j from foreverlink_private.jobs where id=(p_payload->>'job_id')::uuid for update;
  if j.kind='notification.gift_ready' then
   select * into o from foreverlink_private.orders where id=j.order_id for update;
   if (j.delivery_binding->>'revision')::integer is distinct from o.delivery_revision then raise exception using errcode='P0001',message='This delivery was superseded by a contact revision.'; end if;
  end if;
 end if;

 if p_action in ('jobs.prepare','jobs.dispatch') then
  if p_actor is not null then raise exception using errcode='P0001',message='Internal worker access required.'; end if;
  select * into j from foreverlink_private.jobs where id=(p_payload->>'job_id')::uuid for update;
  if j.kind in ('notification.gift_ready','notification.payment_confirmed') then
   if j.status<>'running' or j.lease_token is null or j.lease_token is distinct from (p_payload->>'lease_token')::uuid or j.lease_until is null or j.lease_until<=v_now then raise exception using errcode='P0001',message='Job lease is invalid or expired.'; end if;
   select * into o from foreverlink_private.orders where id=j.order_id for update;
   v_channel:=j.payload->>'channel'; v_destination:=j.delivery_binding->>'destination';
   if o.payment_mode<>'live' or o.content_deleted_at is not null or o.content_cleanup_started_at is not null or o.status in ('CANCELLED','CANCELLATION_PENDING') then raise exception using errcode='P0001',message='Notification order is unavailable.'; end if;
   if nullif(v_destination,'') is null or v_channel is null or v_channel not in ('email','whatsapp') or (v_channel='email' and (char_length(v_destination)>254 or v_destination !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$')) or (v_channel='whatsapp' and v_destination !~ '^\+[1-9][0-9]{7,14}$') then raise exception using errcode='P0001',message='Notification destination is unavailable.'; end if;
   if exists(select 1 from foreverlink_private.delivery_attempts where job_id=j.id and (provider_reference is not null or status in ('accepted','delivered','sending','uncertain'))) then raise exception using errcode='P0001',message='This logical delivery requires provider reconciliation before another send.'; end if;
   if j.kind='notification.gift_ready' then
    if (j.delivery_binding->>'revision')::integer is distinct from o.delivery_revision then raise exception using errcode='P0001',message='This delivery was superseded by a contact revision.'; end if;
    if not foreverlink_private.gift_viewable(o) then raise exception using errcode='P0001',message='This released gift is unavailable for notification.'; end if;
    select * into a from foreverlink_private.artifacts where id=(j.delivery_binding->>'artifact_id')::uuid and order_id=o.id;
    select * into r from foreverlink_private.template_releases where template_key=o.template_key and template_version=o.template_version and enabled;
    if a.id is null or r.template_key is null or a.deleted_at is not null or a.delivery_mode<>'dynamic_template' or a.share_token_hash is null or a.token_secret_id is null or a.template_release_identity is distinct from r.release_identity or j.delivery_binding->>'release_identity' is distinct from a.template_release_identity or j.delivery_binding->>'template_key' is distinct from o.template_key or (j.delivery_binding->>'template_version')::integer is distinct from o.template_version then raise exception using errcode='P0001',message='Gift delivery binding is unavailable.'; end if;
    if v_channel='whatsapp' and not foreverlink_private.delivery_opted_in(o.id,(j.delivery_binding->>'revision')::integer,v_destination) then raise exception using errcode='P0001',message='Recipient WhatsApp opt-in is required.'; end if;
    if p_action='jobs.prepare' then
     v_template:=coalesce(j.delivery_binding->'message_template',p_payload->'_message_template');
     if jsonb_typeof(v_template) is distinct from 'object' or v_template-array['version','whatsapp_name','whatsapp_language']<>'{}'::jsonb or v_template->>'version' is distinct from 'gift-link-v1' or (v_template?'whatsapp_name' and (jsonb_typeof(v_template->'whatsapp_name') is distinct from 'string' or char_length(v_template->>'whatsapp_name') not between 1 and 512 or v_template->>'whatsapp_name' !~ '^[a-z0-9_]+$')) or (v_template?'whatsapp_language' and (jsonb_typeof(v_template->'whatsapp_language') is distinct from 'string' or v_template->>'whatsapp_language' !~ '^[a-z]{2,3}(_[A-Z]{2})?$')) or (v_channel='whatsapp' and (not (v_template?'whatsapp_name') or not (v_template?'whatsapp_language'))) then raise exception using errcode='P0001',message='A supported gift message template is required.'; end if;
     if not (j.delivery_binding?'message_template') then update foreverlink_private.jobs set delivery_binding=delivery_binding||jsonb_build_object('message_template',v_template) where id=j.id; end if;
     select decrypted_secret into v_token from vault.decrypted_secrets where id=a.token_secret_id;
     if v_token is null or encode(extensions.digest(v_token,'sha256'),'hex') is distinct from a.share_token_hash then raise exception using errcode='P0001',message='Gift link recovery is unavailable.'; end if;
    end if;
   else
    if o.paid_at is null or not exists(select 1 from foreverlink_private.payments where order_id=o.id and status='captured' and provider_mode='live') then raise exception using errcode='P0001',message='A financial notification requires verified live payment.'; end if;
    if v_channel<>'email' then raise exception using errcode='P0001',message='Financial notifications require purchaser email.'; end if;
   end if;
   if p_action='jobs.prepare' then
    insert into foreverlink_private.delivery_attempts(order_id,channel,purpose,status,destination_snapshot,job_id,attempt_number)
    values(o.id,v_channel,j.kind,'prepared',jsonb_build_object('destination',v_destination),j.id,j.attempts) on conflict(job_id,attempt_number) where job_id is not null do nothing;
    select id into v_id from foreverlink_private.delivery_attempts where job_id=j.id and attempt_number=j.attempts;
    return jsonb_build_object('delivery_attempt_id',v_id,'idempotency_key','fl-job-'||j.id,'delivery',jsonb_build_object('channel',v_channel,'destination',v_destination,'order_reference',o.reference,'purpose',j.kind)||case when j.kind='notification.gift_ready' then jsonb_build_object('gift_url',r.base_url||'#gift='||v_token,'message_template',v_template) else '{}'::jsonb end);
   end if;
  end if;
 end if;
 return public.fl_production_before_gift_delivery(p_action,p_actor,p_payload);
exception
 when invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then raise exception using errcode='P0001',message='Invalid delivery request values.';
 when unique_violation then raise exception using errcode='P0001',message='Delivery request conflicts with an existing record.';
end $$;

-- Existing authoritative live captures can wake a spent preparation job. This
-- does not create live-payment verification or let Test Mode acquire entitlement.
create function foreverlink_private.wake_paid_gift() returns trigger language plpgsql set search_path='' as $$
begin
 if new.status='captured' and new.provider_mode='live' and new.provider_payment_id is not null and exists(select 1 from foreverlink_private.orders where id=new.order_id and payment_mode='live' and kind='paid' and source='standard' and released_at is null and content_cleanup_started_at is null and content_deleted_at is null and status not in ('CANCELLED','CANCELLATION_PENDING') and amount_minor=new.amount_minor and currency=new.currency) then
  insert into foreverlink_private.jobs(kind,order_id,dedupe_key,status) values('artifact.fulfil',new.order_id,'fulfilment:'||new.order_id,'pending')
  on conflict(dedupe_key) do update set status='pending',max_attempts=greatest(foreverlink_private.jobs.max_attempts,foreverlink_private.jobs.attempts+1),available_at=clock_timestamp(),finished_at=null,last_error=null where foreverlink_private.jobs.status in ('failed','succeeded','awaiting_implementation');
 end if;
 return new;
end $$;
create trigger fl_wake_paid_gift after insert or update of status on foreverlink_private.payments for each row execute function foreverlink_private.wake_paid_gift();

create function foreverlink_private.cleanup_delivery_contacts() returns trigger language plpgsql set search_path='' as $$
begin
 if (new.content_cleanup_started_at is not null or new.content_deleted_at is not null) and old.content_cleanup_started_at is null and old.content_deleted_at is null then
  update foreverlink_private.delivery_revisions set contacts='{}'::jsonb where order_id=new.id;
  update foreverlink_private.delivery_requests set facts=case when facts?'channel' then jsonb_build_object('channel',facts->>'channel') else '{}'::jsonb end where order_id=new.id;
  delete from foreverlink_private.delivery_consents where order_id=new.id;
  update foreverlink_private.delivery_reconciliations set evidence='Removed after gift content cleanup.' where job_id in (select id from foreverlink_private.jobs where order_id=new.id);
  update foreverlink_private.jobs set delivery_binding=delivery_binding-'destination' where order_id=new.id and delivery_binding?'destination';
  update foreverlink_private.delivery_attempts set destination_snapshot=null where order_id=new.id;
 end if;
 return new;
end $$;
create trigger fl_cleanup_delivery_contacts after update of content_cleanup_started_at,content_deleted_at on foreverlink_private.orders for each row execute function foreverlink_private.cleanup_delivery_contacts();

-- Extend the existing admin authorization boundary with safe delivery context.
alter function public.fl_operations(text,uuid,jsonb) rename to fl_operations_before_gift_delivery;
revoke all on function public.fl_operations_before_gift_delivery(text,uuid,jsonb) from public,anon,authenticated,service_role;
create function public.fl_operations(p_action text,p_actor uuid default null,p_payload jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
declare result jsonb;
begin
 result:=public.fl_operations_before_gift_delivery(p_action,p_actor,p_payload);
 if p_action='admin.operations' then
  result:=result||jsonb_build_object(
   'jobs',coalesce((select jsonb_agg(to_jsonb(q)) from (select j.id,j.kind,j.order_id,j.payload->>'channel' as channel,
    foreverlink_private.mask_delivery(j.payload->>'channel',j.delivery_binding->>'destination') as destination_masked,
    j.status,j.attempts,j.max_attempts,j.available_at,j.lease_until,j.last_error,j.created_at,j.finished_at
    from foreverlink_private.jobs j order by j.created_at desc limit 200) q),'[]'::jsonb),
   'delivery_attempts',coalesce((select jsonb_agg(to_jsonb(q)) from (select d.id,d.job_id,d.order_id,d.channel,d.purpose,d.status,d.provider_reference,
    foreverlink_private.mask_delivery(d.channel,d.destination_snapshot->>'destination') as destination_masked,
    d.accepted_at,d.delivered_at,d.failed_at,d.created_at from foreverlink_private.delivery_attempts d order by d.created_at desc limit 100) q),'[]'::jsonb));
 end if;
 return result;
end $$;
revoke all on function public.fl_operations(text,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.fl_operations(text,uuid,jsonb) to service_role;

revoke all on function foreverlink_private.record_initial_delivery(),foreverlink_private.delivery_opted_in(uuid,integer,text),foreverlink_private.bind_delivery_job(),foreverlink_private.guard_delivery_binding(),foreverlink_private.mask_delivery(text,text),foreverlink_private.order_projection_before_delivery(foreverlink_private.orders,uuid,boolean,boolean),foreverlink_private.order_projection(foreverlink_private.orders,uuid,boolean,boolean),foreverlink_private.wake_paid_gift(),foreverlink_private.cleanup_delivery_contacts() from public,anon,authenticated,service_role;
revoke all on function public.fl_production(text,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.fl_production(text,uuid,jsonb) to service_role;
