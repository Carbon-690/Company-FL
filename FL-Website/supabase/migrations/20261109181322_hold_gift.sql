-- Hold Me close v2: private frozen data + reusable public template shell.
-- This entry is intentionally disabled until its exact publication is verified.
create table foreverlink_private.template_releases (
 template_key text not null,
 template_version integer not null check(template_version>0),
 schema_version integer not null check(schema_version>0),
 adapter_version integer not null check(adapter_version>0),
 origin text not null check(origin ~ '^https://[a-z0-9][a-z0-9.-]*[a-z0-9]$'),
 base_url text not null check(base_url ~ '^https://[a-z0-9][a-z0-9.-]*[a-z0-9](/[A-Za-z0-9_/-]*)?/$' and base_url not like '%..%'),
 release_identity text not null check(char_length(release_identity) between 1 and 200),
 enabled boolean not null default false,
 verified_at timestamptz,
 primary key(template_key,template_version),
 check(split_part(base_url,'/',1)||'//'||split_part(base_url,'/',3)=origin),
 check(not enabled or (verified_at is not null and release_identity<>'pending-publication'))
);
insert into foreverlink_private.template_releases(template_key,template_version,schema_version,adapter_version,origin,base_url,release_identity)
values('hold-me-close',2,2,1,'https://fl-hold-me-close.pages.dev','https://fl-hold-me-close.pages.dev/','pending-publication');
alter table foreverlink_private.template_releases enable row level security;
revoke all on foreverlink_private.template_releases from public,anon,authenticated,service_role;

insert into foreverlink_private.personalization_schemas(template_key,version,max_photos,max_videos,allowed_keys)
values('hold-me-close',2,3,0,array['recipient','sender','message','final_message','photos','music']);
-- Existing orders keep their original template/schema snapshots.
update foreverlink_private.products set template_version=2 where id='xxx3' and template_key='hold-me-close';

alter table foreverlink_private.artifacts
 add column delivery_mode text not null default 'private_generated' check(delivery_mode in ('private_generated','dynamic_template')),
 add column template_version integer,
 add column template_release_identity text,
 add column token_secret_id uuid;
comment on column foreverlink_private.artifacts.token_secret_id is 'Private encrypted Vault reference; raw share token is never stored in payloads, session rows or catalogue data.';
create table foreverlink_private.gift_sessions (
 session_hash text primary key check(session_hash ~ '^[a-f0-9]{64}$'),
 artifact_id uuid not null references foreverlink_private.artifacts(id) on delete cascade,
 access_epoch bigint not null check(access_epoch>0),
 preview boolean not null default false,
 preview_owner_id uuid references auth.users(id) on delete cascade,
 created_at timestamptz not null default clock_timestamp(),
 expires_at timestamptz not null,
 check(expires_at>created_at and expires_at<=created_at+interval '15 minutes'),
 check((preview and preview_owner_id is not null) or (not preview and preview_owner_id is null))
);
create index fl_gift_sessions_artifact on foreverlink_private.gift_sessions(artifact_id,expires_at);
create index fl_gift_sessions_expiry on foreverlink_private.gift_sessions(expires_at);
create index fl_gift_sessions_preview_owner on foreverlink_private.gift_sessions(preview_owner_id) where preview_owner_id is not null;
create table foreverlink_private.gift_attempts (
 subject text primary key check(char_length(subject) between 1 and 180),
 window_started_at timestamptz not null,
 attempts integer not null check(attempts between 1 and 1000000)
);
alter table foreverlink_private.gift_sessions enable row level security;
alter table foreverlink_private.gift_attempts enable row level security;
revoke all on foreverlink_private.gift_sessions,foreverlink_private.gift_attempts from public,anon,authenticated,service_role;

-- Keep schema-one validation intact; v2 deliberately adds only its own rules.
alter function foreverlink_private.validate_personalization(uuid,jsonb,integer,boolean) rename to validate_personalization_before_hold;
create function foreverlink_private.validate_personalization(p_order uuid,p_data jsonb,p_version integer,p_final boolean default false) returns void
language plpgsql set search_path='' as $$
declare template text;
begin
 select template_key into template from foreverlink_private.orders where id=p_order;
 if template='hold-me-close' and p_version=2 then
   -- Existing validator handles required text, ready UUIDs, own-order MIME,
   -- duplicate files, maximum count and schema/snapshot equality.
   perform foreverlink_private.validate_personalization_before_hold(p_order,p_data-'final_message',p_version,p_final);
   if p_data ? 'final_message' and (jsonb_typeof(p_data->'final_message')<>'string' or char_length(p_data->>'final_message')>1000) then
     raise exception using errcode='P0001',message='Final message must contain at most 1000 characters.';
   end if;
   if p_final and (jsonb_typeof(p_data->'photos') is distinct from 'array' or jsonb_array_length(p_data->'photos')<>3) then
     raise exception using errcode='P0001',message='Choose exactly three photos before submitting.';
   end if;
 else
   perform foreverlink_private.validate_personalization_before_hold(p_order,p_data,p_version,p_final);
 end if;
end $$;
revoke all on function foreverlink_private.validate_personalization_before_hold(uuid,jsonb,integer,boolean),foreverlink_private.validate_personalization(uuid,jsonb,integer,boolean) from public,anon,authenticated,service_role;

create function foreverlink_private.hold_payload(p_data jsonb) returns jsonb language sql immutable set search_path='' as $$
 select jsonb_build_object('recipient',p_data->>'recipient','sender',p_data->>'sender','message',p_data->>'message',
   'photos',(select jsonb_agg(jsonb_build_object('id',value) order by ord) from jsonb_array_elements_text(p_data->'photos') with ordinality a(value,ord)),
   'music',case when nullif(p_data->>'music','') is not null then jsonb_build_object('id',p_data->>'music') else 'null'::jsonb end)
   ||case when p_data ? 'final_message' then jsonb_build_object('final_message',p_data->>'final_message') else '{}'::jsonb end;
$$;
create function foreverlink_private.hold_manifest(p_order uuid,p_data jsonb) returns jsonb language sql stable set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('id',u.id,'bucket',u.bucket,'path',u.path,'content_type',u.content_type,'size_bytes',u.size_bytes) order by wanted.ord),'[]'::jsonb)
 from (select value::uuid as id,ord from jsonb_array_elements_text(p_data->'photos') with ordinality x(value,ord)
       union all select (p_data->>'music')::uuid,4 where nullif(p_data->>'music','') is not null) wanted
 join foreverlink_private.uploads u on u.id=wanted.id and u.order_id=p_order and u.status='ready';
$$;

-- One predicate: confirmed signed delivery remains a separate, unchanged fact.
create function foreverlink_private.gift_viewable(p foreverlink_private.orders) returns boolean language sql stable set search_path='' as $$
 select p.released_at is not null and p.expires_at>now() and p.content_deleted_at is null and p.content_cleanup_started_at is null
 and p.status not in ('CANCELLED','CANCELLATION_PENDING')
 and exists(select 1 from foreverlink_private.artifacts a where a.order_id=p.id and a.deleted_at is null and a.released_at is not null
   and (a.delivery_mode='private_generated' or exists(select 1 from foreverlink_private.template_releases r where r.template_key=p.template_key and r.template_version=p.template_version and r.release_identity=a.template_release_identity and r.enabled)))
 and (p.source='custom' or exists(
   select 1 from foreverlink_private.delivery_attempts d where d.order_id=p.id and d.purpose='notification.gift_ready'
   and d.provider_reference is not null and ((d.accepted_at is not null and d.accepted_at>=p.released_at) or (d.delivered_at is not null and d.delivered_at>=date_trunc('second',p.released_at)))));
$$;

-- Old output mode retains its exact private Storage evidence requirement.
create or replace function foreverlink_private.release_order(p_order uuid,p_actor uuid,p_version text) returns void
language plpgsql set search_path='' as $$
declare o foreverlink_private.orders%rowtype; t foreverlink_private.custom_tickets%rowtype; a foreverlink_private.artifacts%rowtype; r foreverlink_private.template_releases%rowtype; pers foreverlink_private.personalizations%rowtype; v_now timestamptz:=clock_timestamp(); v_expiry timestamptz;
begin
 select * into t from foreverlink_private.custom_tickets where order_id=p_order for update;
 select * into o from foreverlink_private.orders where id=p_order for update;
 if not found then raise exception using errcode='P0001',message='Order not found.'; end if;
 if o.released_at is not null then
   if o.final_artifact_version is distinct from p_version then raise exception using errcode='P0001',message='Released artifact versions cannot be replaced.'; end if;
   return;
 end if;
 if o.content_deleted_at is not null or o.content_cleanup_started_at is not null or o.fulfilment_status not in ('submitted','preparing','ready') or o.status in ('CANCELLED','CANCELLATION_PENDING') then raise exception using errcode='P0001',message='Order is not releasable.'; end if;
 if o.kind='paid' and not exists(select 1 from foreverlink_private.payments where order_id=o.id and status='captured' and amount_minor=o.amount_minor and currency=o.currency and provider_payment_id is not null) then raise exception using errcode='P0001',message='Release requires full verified payment.'; end if;
 if o.kind='free' and not exists(select 1 from foreverlink_private.free_reservations where order_id=o.id and status in ('reserved','consumed')) then raise exception using errcode='P0001',message='Release requires an admitted free allowance reservation.'; end if;
 if o.source='custom' then
   if p_actor is null or not exists(select 1 from foreverlink_private.admin_users where user_id=p_actor and enabled) or t.status<>'APPROVED' or t.approval_recorded_at is null or t.design_started_at is null or t.cancellation_requested_at is not null or t.quote_accepted_version is distinct from t.quote_version or t.notification_channels is null then raise exception using errcode='P0001',message='Custom release requires admin authority, accepted scope, final approval and notification choice.'; end if;
 elsif not exists(select 1 from foreverlink_private.personalizations where order_id=o.id and locked_at is not null) then raise exception using errcode='P0001',message='Release requires locked personalization.';
 end if;
 select * into a from foreverlink_private.artifacts where order_id=o.id for update;
 if not found or nullif(btrim(p_version),'') is null or a.renderer_version is distinct from p_version or a.generated_at is null or a.generated_at>v_now or a.deleted_at is not null then raise exception using errcode='P0001',message='A real generated artifact is required before release.'; end if;
 if a.delivery_mode='dynamic_template' then
   select * into r from foreverlink_private.template_releases where template_key=o.template_key and template_version=o.template_version and enabled for share;
   if not found or o.source<>'standard' or o.template_key<>'hold-me-close' or o.template_version<>2 or a.template_key is distinct from o.template_key or a.template_version is distinct from o.template_version or a.template_release_identity is distinct from r.release_identity or r.schema_version<>2 or r.adapter_version<>1 or a.share_token_hash is null or a.token_secret_id is null or not exists(select 1 from vault.secrets where id=a.token_secret_id) then raise exception using errcode='P0001',message='An enabled verified template and private gift capability are required.'; end if;
   select * into pers from foreverlink_private.personalizations where order_id=o.id;
   perform foreverlink_private.validate_personalization(o.id,pers.data,pers.schema_version,true);
   if a.private_payload is distinct from foreverlink_private.hold_payload(pers.data) or a.media_manifest is distinct from foreverlink_private.hold_manifest(o.id,pers.data) then raise exception using errcode='P0001',message='Frozen gift evidence does not match locked personalization.'; end if;
 else
   if a.output_bucket is distinct from 'foreverlink-artifacts' or a.output_path is null or a.output_path !~ ('^orders/'||o.id::text||'/artifact/[A-Za-z0-9_./-]+$') or a.output_path like '%..%' or not exists(select 1 from storage.objects where bucket_id=a.output_bucket and name=a.output_path and (metadata->>'size')::bigint>0) then raise exception using errcode='P0001',message='A real generated private artifact is required before release.'; end if;
 end if;
 v_expiry:=case when o.kind='free' then v_now+interval '24 hours' else v_now+make_interval(months=>o.hosting_months) end;
 update foreverlink_private.artifacts set released_at=v_now,artifact_url=null where id=a.id;
 update foreverlink_private.orders set ready_at=coalesce(ready_at,v_now),released_at=v_now,expires_at=v_expiry,retention_until=v_expiry+case when kind='paid' then interval '7 days' else interval '0' end,final_artifact_url=null,final_artifact_version=p_version,fulfilment_status='released',status='READY' where id=o.id;
 if o.source='custom' then
   update foreverlink_private.custom_tickets set status='READY',released_at=v_now where id=t.id;
   insert into foreverlink_private.jobs(kind,order_id,dedupe_key,payload,status)
   select 'notification.custom_release',o.id,'custom-release:'||t.id||':'||ch,jsonb_build_object('ticket_id',t.id,'channel',ch),'pending' from jsonb_array_elements_text(t.notification_channels) ch where true on conflict(dedupe_key) do nothing;
 else
   insert into foreverlink_private.jobs(kind,order_id,dedupe_key,payload,status)
   select 'notification.gift_ready',o.id,'gift-ready:'||o.id||':'||ch,jsonb_build_object('channel',ch),'pending' from jsonb_object_keys(o.operational_delivery) ch where ch in ('email','whatsapp') and nullif(o.operational_delivery->>ch,'') is not null on conflict(dedupe_key) do nothing;
 end if;
 insert into foreverlink_private.admin_activity(actor_id,action,target_id,details) values(p_actor,'order.release',o.id::text,jsonb_build_object('renderer_version',p_version,'delivery_mode',a.delivery_mode));
end $$;
revoke all on function foreverlink_private.release_order(uuid,uuid,text) from public,anon,authenticated,service_role;

-- Template identity and URL cannot drift after a prepared gift binds them.
create function foreverlink_private.guard_template_release() returns trigger language plpgsql set search_path='' as $$
begin
 if (new.origin,new.base_url,new.release_identity,new.schema_version,new.adapter_version,new.template_key,new.template_version) is distinct from (old.origin,old.base_url,old.release_identity,old.schema_version,old.adapter_version,old.template_key,old.template_version)
 and (old.enabled or exists(select 1 from foreverlink_private.artifacts a where a.template_key=old.template_key and a.template_version=old.template_version and a.template_release_identity=old.release_identity)) then
   raise exception using errcode='P0001',message='A bound template release is immutable; publish a new version.';
 end if;
 return new;
end $$;
create trigger fl_template_release_immutable before update on foreverlink_private.template_releases for each row execute function foreverlink_private.guard_template_release();

-- Cleanup begins with revocation; physical Storage deletion can safely retry.
create function foreverlink_private.cleanup_gift_capabilities() returns trigger language plpgsql set search_path='' as $$
begin
 if (new.content_cleanup_started_at is not null or new.content_deleted_at is not null) and old.content_cleanup_started_at is null and old.content_deleted_at is null then
   delete from foreverlink_private.gift_sessions s using foreverlink_private.artifacts a where s.artifact_id=a.id and a.order_id=new.id;
   delete from vault.secrets v using foreverlink_private.artifacts a where a.order_id=new.id and a.token_secret_id=v.id;
   update foreverlink_private.artifacts set token_secret_id=null where order_id=new.id;
 end if;
 return new;
end $$;
create trigger fl_gift_cleanup after update of content_cleanup_started_at,content_deleted_at on foreverlink_private.orders for each row execute function foreverlink_private.cleanup_gift_capabilities();

create function foreverlink_private.cleanup_deleted_gift_token() returns trigger language plpgsql set search_path='' as $$
begin
 delete from vault.secrets where id=old.token_secret_id;
 return old;
end $$;
create trigger fl_gift_token_delete before delete on foreverlink_private.artifacts for each row execute function foreverlink_private.cleanup_deleted_gift_token();
revoke all on function foreverlink_private.cleanup_deleted_gift_token() from public,anon,authenticated,service_role;

-- Durable counters return denial instead of raising (which would undo counts).
create function foreverlink_private.consume_gift_attempt(p_subject text,p_limit integer) returns boolean language plpgsql set search_path='' as $$
declare hits integer; v_now timestamptz:=clock_timestamp();
begin
 insert into foreverlink_private.gift_attempts(subject,window_started_at,attempts) values(p_subject,v_now,1)
 on conflict(subject) do update set window_started_at=case when foreverlink_private.gift_attempts.window_started_at<=v_now-interval '15 minutes' then v_now else foreverlink_private.gift_attempts.window_started_at end,
 attempts=case when foreverlink_private.gift_attempts.window_started_at<=v_now-interval '15 minutes' then 1 else least(foreverlink_private.gift_attempts.attempts+1,1000000) end returning attempts into hits;
 return hits<=p_limit;
end $$;

create function public.fl_gift(p_action text,p_actor uuid default null,p_payload jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
#variable_conflict use_column
declare o foreverlink_private.orders%rowtype; a foreverlink_private.artifacts%rowtype; p foreverlink_private.personalizations%rowtype; r foreverlink_private.template_releases%rowtype; s foreverlink_private.gift_sessions%rowtype; j foreverlink_private.jobs%rowtype; f foreverlink_private.uploads%rowtype;
 v_now timestamptz:=clock_timestamp(); deadline timestamptz; raw_token text; secret_id uuid; session_hash text; can_release boolean; result jsonb; success boolean;
begin
 if p_action is null or jsonb_typeof(p_payload) is distinct from 'object' then raise exception using errcode='P0001',message='Invalid gift request.'; end if;
 if p_action='origin.allowed' then
   return jsonb_build_object('allowed',exists(select 1 from foreverlink_private.template_releases where origin=p_payload->>'origin' and enabled));
 end if;
 if p_action in ('jobs.prepare','jobs.finish') then
   if p_actor is not null then raise exception using errcode='P0001',message='Internal worker access required.'; end if;
   select * into j from foreverlink_private.jobs where id=(p_payload->>'job_id')::uuid for update;
   if not found or j.kind<>'artifact.fulfil' or j.status<>'running' or j.lease_until is null or j.lease_until<=v_now or j.lease_token is null or j.lease_token is distinct from (p_payload->>'lease_token')::uuid then raise exception using errcode='P0001',message='Job lease is invalid or expired.'; end if;
   if p_action='jobs.prepare' then return jsonb_build_object('order_id',j.order_id,'template_key','hold-me-close','template_version',2); end if;
   if jsonb_typeof(p_payload->'success') is distinct from 'boolean' then raise exception using errcode='P0001',message='A job outcome is required.'; end if;
   success:=(p_payload->>'success')::boolean;
   if success and not exists(select 1 from foreverlink_private.artifacts a join foreverlink_private.orders o on o.id=a.order_id where o.id=j.order_id and a.delivery_mode='dynamic_template' and a.generated_at is not null and a.released_at is not null and a.deleted_at is null and o.released_at is not null and o.content_cleanup_started_at is null and o.content_deleted_at is null) then raise exception using errcode='P0001',message='Gift completion requires real prepared and released evidence.'; end if;
   update foreverlink_private.jobs set status=case when success then 'succeeded' when attempts>=max_attempts then 'failed' else 'pending' end,
     available_at=case when success then available_at else v_now+least(interval '24 hours',interval '1 minute'*power(2,attempts)) end,
     lease_until=null,lease_token=null,finished_at=case when success or attempts>=max_attempts then v_now end,last_error=case when success then null else left(coalesce(p_payload->>'error','Gift preparation failed.'),500) end where id=j.id;
   return jsonb_build_object('job',jsonb_build_object('id',j.id,'success',success));
 end if;
 if p_action in ('gifts.prepare','gifts.preview','gifts.link','gifts.prepare_internal') then
   if p_action='gifts.prepare_internal' then
     if p_actor is not null then raise exception using errcode='P0001',message='Internal worker access required.'; end if;
   elsif p_actor is null or not exists(select 1 from auth.users u where u.id=p_actor and u.email_confirmed_at is not null and u.email is not null and not coalesce(u.is_anonymous,false)) then raise exception using errcode='P0001',message='A verified account is required.';
   end if;
   select * into o from foreverlink_private.orders where id=(p_payload->>'order_id')::uuid for update;
   if not found or (p_action<>'gifts.prepare_internal' and o.current_owner_id is distinct from p_actor) then raise exception using errcode='P0001',message='Order not found or access denied.'; end if;
   if o.source<>'standard' or o.template_key is distinct from 'hold-me-close' or o.template_version<>2 then raise exception using errcode='P0001',message='This gift template version is not available.'; end if;
   if o.content_deleted_at is not null or o.content_cleanup_started_at is not null or o.status in ('CANCELLED','CANCELLATION_PENDING') then raise exception using errcode='P0001',message='This gift is no longer available.'; end if;
   select * into p from foreverlink_private.personalizations where order_id=o.id for update;
   if not found or p.locked_at is null then raise exception using errcode='P0001',message='Submit personalization before preparing this gift.'; end if;
   select * into r from foreverlink_private.template_releases where template_key=o.template_key and template_version=o.template_version for share;
   if not found or r.schema_version<>p.schema_version or r.adapter_version<>1 then raise exception using errcode='P0001',message='This gift template version is not supported.'; end if;
   select * into a from foreverlink_private.artifacts where order_id=o.id for update;
   if p_action in ('gifts.prepare','gifts.prepare_internal') then
     perform foreverlink_private.validate_personalization(o.id,p.data,p.schema_version,true);
     if a.id is null then
       raw_token:=encode(extensions.gen_random_bytes(32),'hex');
       secret_id:=vault.create_secret(raw_token,'foreverlink_gift_'||o.id::text,'Private stable gift capability; destroy when content cleanup begins.');
       insert into foreverlink_private.artifacts(order_id,template_key,template_version,delivery_mode,share_token_hash,token_secret_id,private_payload,media_manifest,renderer_version,generated_at,template_release_identity)
       values(o.id,o.template_key,o.template_version,'dynamic_template',encode(extensions.digest(raw_token,'sha256'),'hex'),secret_id,foreverlink_private.hold_payload(p.data),foreverlink_private.hold_manifest(o.id,p.data),'hold-me-close/2',v_now,case when r.enabled then r.release_identity end) returning * into a;
     elsif a.delivery_mode<>'dynamic_template' or a.deleted_at is not null or a.share_token_hash is null or a.token_secret_id is null or a.template_key is distinct from o.template_key or a.template_version is distinct from o.template_version or a.private_payload is distinct from foreverlink_private.hold_payload(p.data) or a.media_manifest is distinct from foreverlink_private.hold_manifest(o.id,p.data) then
       raise exception using errcode='P0001',message='Prepared gift evidence cannot be replaced.';
     end if;
     if r.enabled and a.template_release_identity is null then update foreverlink_private.artifacts set template_release_identity=r.release_identity where id=a.id returning * into a; end if;
     can_release:=(o.kind='paid' and exists(select 1 from foreverlink_private.payments where order_id=o.id and status='captured' and amount_minor=o.amount_minor and currency=o.currency and provider_payment_id is not null)) or (o.kind='free' and exists(select 1 from foreverlink_private.free_reservations where order_id=o.id and status in ('reserved','consumed')));
     if r.enabled and can_release then perform foreverlink_private.release_order(o.id,null,a.renderer_version); end if;
     select * into o from foreverlink_private.orders where id=o.id;
     return jsonb_build_object('prepared',true,'generated_at',a.generated_at,'template_key',o.template_key,'template_version',o.template_version,'released',o.released_at is not null,'viewable',r.enabled and foreverlink_private.gift_viewable(o));
   end if;
   if r.enabled and a.id is not null and a.delivery_mode='dynamic_template' and a.template_release_identity is null then update foreverlink_private.artifacts set template_release_identity=r.release_identity where id=a.id returning * into a; end if;
   if not r.enabled or a.id is null or a.delivery_mode<>'dynamic_template' or a.generated_at is null or a.deleted_at is not null or a.template_release_identity is distinct from r.release_identity then raise exception using errcode='P0001',message='This prepared gift is unavailable.'; end if;
   if p_action='gifts.link' then
     if not foreverlink_private.gift_viewable(o) then raise exception using errcode='P0001',message='This gift is not yet available to share.'; end if;
     select decrypted_secret into raw_token from vault.decrypted_secrets where id=a.token_secret_id;
     if raw_token is null or encode(extensions.digest(raw_token,'sha256'),'hex') is distinct from a.share_token_hash then raise exception using errcode='P0001',message='Gift link recovery is unavailable.'; end if;
     return jsonb_build_object('url',r.base_url||'#gift='||raw_token,'preview',false,'template_key',o.template_key,'template_version',o.template_version);
   end if;
   if o.released_at is not null and o.expires_at<=v_now then raise exception using errcode='P0001',message='This gift has expired.'; end if;
   session_hash:=p_payload->>'_session_hash';
   if coalesce(session_hash,'') !~ '^[a-f0-9]{64}$' then raise exception using errcode='P0001',message='A secure recipient session is required.'; end if;
   delete from foreverlink_private.gift_sessions where expires_at<=v_now;
   if (select count(*) from foreverlink_private.gift_sessions where artifact_id=a.id)>=200 then raise exception using errcode='P0001',message='Too many active gift sessions; try again later.'; end if;
   deadline:=least(v_now+interval '15 minutes',coalesce(o.expires_at,v_now+interval '15 minutes'));
   insert into foreverlink_private.gift_sessions(session_hash,artifact_id,access_epoch,preview,preview_owner_id,created_at,expires_at) values(session_hash,a.id,a.access_epoch,true,p_actor,v_now,deadline);
   return jsonb_build_object('url',r.base_url,'expires_at',deadline,'preview',true,'template_key',o.template_key,'template_version',o.template_version);
 end if;
 if p_action='recipient.inspect' then
   if coalesce(p_payload->>'_client_hash','') !~ '^[a-f0-9]{64}$' or coalesce(p_payload->>'_share_hash','') !~ '^[a-f0-9]{64}$' then return jsonb_build_object('denied',true,'reason','unavailable'); end if;
   if not foreverlink_private.consume_gift_attempt('global:recipient-open',5000) then return jsonb_build_object('denied',true,'reason','rate_limited'); end if;
   if not foreverlink_private.consume_gift_attempt('client:'||(p_payload->>'_client_hash'),60) then return jsonb_build_object('denied',true,'reason','rate_limited'); end if;
   select * into a from foreverlink_private.artifacts where share_token_hash=p_payload->>'_share_hash';
   if not found then return jsonb_build_object('denied',true,'reason','unavailable'); end if;
   if not foreverlink_private.consume_gift_attempt('artifact:'||a.id::text,60) then return jsonb_build_object('denied',true,'reason','rate_limited'); end if;
   if not foreverlink_private.consume_gift_attempt('gift:'||a.id::text||':'||(p_payload->>'_client_hash'),12) then return jsonb_build_object('denied',true,'reason','rate_limited'); end if;
   select * into o from foreverlink_private.orders where id=a.order_id;
   if not found or not foreverlink_private.gift_viewable(o) or a.delivery_mode<>'dynamic_template' or a.deleted_at is not null or a.generated_at is null or o.template_key is distinct from p_payload->>'_template_key' or o.template_version::text is distinct from p_payload->>'_template_version' or not exists(select 1 from foreverlink_private.template_releases where template_key=o.template_key and template_version=o.template_version and release_identity=a.template_release_identity and enabled) then return jsonb_build_object('denied',true,'reason','unavailable'); end if;
   select * into p from foreverlink_private.personalizations where order_id=o.id;
   return jsonb_build_object('pin_hash',p.pin_hash,'epoch',a.access_epoch);
 end if;
 if p_action='recipient.open' then
   if coalesce(p_payload->>'_share_hash','') !~ '^[a-f0-9]{64}$' then raise exception using errcode='P0001',message='Gift access is unavailable.'; end if;
   select * into a from foreverlink_private.artifacts where share_token_hash=p_payload->>'_share_hash';
   if not found then raise exception using errcode='P0001',message='Gift access is unavailable.'; end if;
   select * into o from foreverlink_private.orders where id=a.order_id for share;
   select * into a from foreverlink_private.artifacts where id=a.id for update;
   select * into p from foreverlink_private.personalizations where order_id=o.id;
   if not foreverlink_private.gift_viewable(o) or a.delivery_mode<>'dynamic_template' or a.generated_at is null or a.deleted_at is not null or a.share_token_hash is distinct from p_payload->>'_share_hash' or a.access_epoch::text is distinct from p_payload->>'_epoch' or p.pin_hash is distinct from p_payload->>'_pin_hash' or o.template_key is distinct from p_payload->>'_template_key' or o.template_version::text is distinct from p_payload->>'_template_version' then raise exception using errcode='P0001',message='Gift access is unavailable.'; end if;
   select * into r from foreverlink_private.template_releases where template_key=o.template_key and template_version=o.template_version and release_identity=a.template_release_identity and enabled for share;
   if not found then raise exception using errcode='P0001',message='Gift access is unavailable.'; end if;
   session_hash:=p_payload->>'_session_hash';
   if coalesce(session_hash,'') !~ '^[a-f0-9]{64}$' then raise exception using errcode='P0001',message='A secure recipient session is required.'; end if;
   delete from foreverlink_private.gift_sessions where expires_at<=v_now;
   if (select count(*) from foreverlink_private.gift_sessions where artifact_id=a.id)>=200 then raise exception using errcode='P0001',message='Too many active gift sessions; try again later.'; end if;
   deadline:=least(v_now+interval '15 minutes',o.expires_at);
   insert into foreverlink_private.gift_sessions(session_hash,artifact_id,access_epoch,created_at,expires_at) values(session_hash,a.id,a.access_epoch,v_now,deadline);
   return public.fl_gift('recipient.session',null,jsonb_build_object('_session_hash',session_hash));
 end if;
 if p_action in ('recipient.session','recipient.media') then
   if coalesce(p_payload->>'_session_hash','') !~ '^[a-f0-9]{64}$' then raise exception using errcode='P0001',message='Gift access is unavailable.'; end if;
   select * into s from foreverlink_private.gift_sessions where session_hash=p_payload->>'_session_hash';
   if not found or s.expires_at<=v_now then raise exception using errcode='P0001',message='Gift access is unavailable.'; end if;
   select * into a from foreverlink_private.artifacts where id=s.artifact_id;
   select * into o from foreverlink_private.orders where id=a.order_id for share;
   select * into a from foreverlink_private.artifacts where id=s.artifact_id for share;
   if a.id is null or o.id is null or a.access_epoch<>s.access_epoch or a.delivery_mode<>'dynamic_template' or a.generated_at is null or a.deleted_at is not null or a.private_payload is null or o.content_deleted_at is not null or o.content_cleanup_started_at is not null or o.status in ('CANCELLED','CANCELLATION_PENDING') or (s.preview and (o.current_owner_id is distinct from s.preview_owner_id or (o.released_at is not null and o.expires_at<=v_now))) or (not s.preview and not foreverlink_private.gift_viewable(o)) then raise exception using errcode='P0001',message='Gift access is unavailable.'; end if;
   select * into r from foreverlink_private.template_releases where template_key=o.template_key and template_version=o.template_version and release_identity=a.template_release_identity and enabled for share;
   if not found then raise exception using errcode='P0001',message='Gift access is unavailable.'; end if;
   if p_action='recipient.media' then
     select * into f from foreverlink_private.uploads where id=(p_payload->>'upload_id')::uuid and order_id=o.id and status='ready';
     if not found or not exists(select 1 from jsonb_array_elements(a.media_manifest) x where x->>'id'=f.id::text and x->>'bucket'=f.bucket and x->>'path'=f.path and x->>'content_type'=f.content_type and x->>'size_bytes'=f.size_bytes::text) then raise exception using errcode='P0001',message='Gift media is unavailable.'; end if;
     return jsonb_build_object('upload',jsonb_build_object('id',f.id,'bucket',f.bucket,'path',f.path,'content_type',f.content_type,'size_bytes',f.size_bytes));
   end if;
   -- Only the frozen display contract crosses this boundary. The API strips the
   -- private upload projection after constructing media-gateway URLs.
   return jsonb_build_object('expires_at',s.expires_at,'preview',s.preview,'template_key',o.template_key,'template_version',o.template_version,'payload',a.private_payload,'uploads',a.media_manifest);
 end if;
 raise exception using errcode='P0001',message='Unknown gift action.';
end $$;
revoke all on function public.fl_gift(text,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.fl_gift(text,uuid,jsonb) to service_role;

-- Only this supported version can become an executable fulfilment job.
create function foreverlink_private.hold_job_ready(p_order uuid) returns boolean language sql stable set search_path='' as $$
 select exists(select 1 from foreverlink_private.orders o
 join foreverlink_private.personalizations p on p.order_id=o.id
 join foreverlink_private.template_releases r on r.template_key=o.template_key and r.template_version=o.template_version
 where o.id=p_order and o.source='standard' and o.template_key='hold-me-close' and o.template_version=2
 and p.schema_version=2 and p.locked_at is not null and r.enabled and r.schema_version=2 and r.adapter_version=1
 and o.content_deleted_at is null and o.content_cleanup_started_at is null and o.status not in ('CANCELLED','CANCELLATION_PENDING')
 and (o.released_at is null or o.expires_at>now())
 and ((o.kind='paid' and exists(select 1 from foreverlink_private.payments pay where pay.order_id=o.id and pay.status='captured' and pay.amount_minor=o.amount_minor and pay.currency=o.currency and pay.provider_payment_id is not null))
   or (o.kind='free' and exists(select 1 from foreverlink_private.free_reservations f where f.order_id=o.id and f.status in ('reserved','consumed')))));
$$;
revoke all on function foreverlink_private.hold_job_ready(uuid) from public,anon,authenticated,service_role;

-- Minimal edits to the effective delivery-receipts function. Abort rather than
-- patch an unexpected deployed definition; preserve every unrelated branch.
do $patch$
declare definition text; old_text text; new_text text;
begin
 definition:=pg_get_functiondef('public.fl_production(text,uuid,jsonb)'::regprocedure);
 old_text:='insert into foreverlink_private.personalizations(order_id,data) values(o.id,coalesce(p_payload->''personalization'',''{}''::jsonb))';
 new_text:='insert into foreverlink_private.personalizations(order_id,data,schema_version) values(o.id,coalesce(p_payload->''personalization'',''{}''::jsonb),o.template_version)';
 if (length(definition)-length(replace(definition,old_text,'')))/length(old_text)<>1 then raise exception 'Expected one draft personalization insert.'; end if;
 definition:=replace(definition,old_text,new_text);
 old_text:='perform foreverlink_private.validate_personalization(o.id,pers.data,1,false);';
 if (length(definition)-length(replace(definition,old_text,'')))/length(old_text)<>1 then raise exception 'Expected one draft schema validation.'; end if;
 definition:=replace(definition,old_text,'perform foreverlink_private.validate_personalization(o.id,pers.data,o.template_version,false);');
 old_text:='return jsonb_build_object(''personalization'',jsonb_build_object(''order_id'',o.id,''data'',pers.data';
 if (length(definition)-length(replace(definition,old_text,'')))/length(old_text)<>1 then raise exception 'Expected one personalization metadata projection.'; end if;
 definition:=replace(definition,old_text,'return jsonb_build_object(''template_key'',o.template_key,''template_version'',o.template_version,''personalization'',jsonb_build_object(''order_id'',o.id,''data'',pers.data');
 -- Supported fulfilment alone joins the existing durable worker queue.
 old_text:='kind in (''content.delete'',''upload.delete'',''notification.custom_release'',''notification.gift_ready'',''notification.payment_confirmed'') and attempts<max_attempts';
 if (length(definition)-length(replace(definition,old_text,'')))/length(old_text)<>1 then raise exception 'Expected one worker claim allowlist.'; end if;
 definition:=replace(definition,old_text,'kind in (''content.delete'',''upload.delete'',''notification.custom_release'',''notification.gift_ready'',''notification.payment_confirmed'',''artifact.fulfil'') and attempts<max_attempts and (kind<>''artifact.fulfil'' or foreverlink_private.hold_job_ready(order_id))');
 old_text:='if p_action=''jobs.schedule'' then';
 if (length(definition)-length(replace(definition,old_text,'')))/length(old_text)<>1 then raise exception 'Expected one worker schedule branch.'; end if;
 definition:=replace(definition,old_text,'if p_action=''jobs.schedule'' then
   delete from foreverlink_private.gift_sessions where expires_at<=v_now;
   delete from foreverlink_private.gift_attempts where window_started_at<v_now-interval ''1 day'';
   update foreverlink_private.jobs set status=''pending'',available_at=v_now where kind=''artifact.fulfil'' and status=''awaiting_implementation'' and foreverlink_private.hold_job_ready(order_id);');
 old_text:='elsif p_action in (''jobs.prepare'',''jobs.dispatch'',''jobs.finish'') then';
 if (length(definition)-length(replace(definition,old_text,'')))/length(old_text)<>1 then raise exception 'Expected one worker preparation branch.'; end if;
 definition:=replace(definition,old_text,'elsif p_action in (''jobs.prepare'',''jobs.dispatch'',''jobs.finish'') then
   if p_action in (''jobs.prepare'',''jobs.finish'') and exists(select 1 from foreverlink_private.jobs where id=(p_payload->>''job_id'')::uuid and kind=''artifact.fulfil'') then return public.fl_gift(p_action,p_actor,p_payload); end if;');
 execute definition;
 -- Add the template key and replace only the old delivery-time viewing gate.
 definition:=pg_get_functiondef('foreverlink_private.order_projection(foreverlink_private.orders,uuid,boolean,boolean)'::regprocedure);
 old_text:='''template_version'',p.template_version';
 if (length(definition)-length(replace(definition,old_text,'')))/length(old_text)<>1 then raise exception 'Expected one template snapshot projection.'; end if;
 definition:=replace(definition,old_text,'''template_key'',p.template_key,''template_version'',p.template_version');
 old_text:='p.released_at is not null and p.expires_at>now() and p.content_deleted_at is null and p.content_cleanup_started_at is null and (p.source=''custom'' or p.delivered_at is not null)';
 if (length(definition)-length(replace(definition,old_text,'')))/length(old_text)<>1 then raise exception 'Expected one recipient availability predicate.'; end if;
 definition:=replace(definition,old_text,'foreverlink_private.gift_viewable(p)');
 execute definition;
end $patch$;

revoke all on function foreverlink_private.hold_payload(jsonb),foreverlink_private.hold_manifest(uuid,jsonb),foreverlink_private.gift_viewable(foreverlink_private.orders),foreverlink_private.guard_template_release(),foreverlink_private.cleanup_gift_capabilities(),foreverlink_private.consume_gift_attempt(text,integer) from public,anon,authenticated,service_role;
comment on function public.fl_gift(text,uuid,jsonb) is 'Service-only recipient/owner boundary. Edge verifies salted PIN then supplies exact inspected pin_hash+epoch. Never expose internal inspect or upload metadata to browser responses.';
