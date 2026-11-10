-- Durable runtime operations. Secrets are generated inside Postgres and encrypted
-- in Vault; neither migration text, browser code nor cron command contains them.
create extension if not exists pg_cron;
create extension if not exists pg_net;

create table foreverlink_private.worker_credentials (
 singleton boolean primary key default true check(singleton),
 token_hash text not null check(token_hash ~ '^[a-f0-9]{64}$'),
 rotated_at timestamptz not null default now()
);
alter table foreverlink_private.worker_credentials enable row level security;
revoke all on foreverlink_private.worker_credentials from public,anon,authenticated,service_role;
do $$
declare token text;
begin
 if not exists(select 1 from vault.secrets where name='foreverlink_worker_token') then
   token:=encode(extensions.gen_random_bytes(32),'hex');
   perform vault.create_secret(token,'foreverlink_worker_token','Forever Link private cleanup worker; never expose to clients.');
 else select decrypted_secret into token from vault.decrypted_secrets where name='foreverlink_worker_token'; end if;
 insert into foreverlink_private.worker_credentials(singleton,token_hash) values(true,encode(extensions.digest(token,'sha256'),'hex'));
 if not exists(select 1 from vault.secrets where name='foreverlink_project_url') then
   perform vault.create_secret('https://wbmymigalgpaictdhxhq.supabase.co','foreverlink_project_url','Forever Link API origin');
 end if;
end $$;
create table foreverlink_private.worker_runs (
 id bigint generated always as identity primary key,
 requested_at timestamptz not null default now(),
 request_id bigint not null
);
alter table foreverlink_private.worker_runs enable row level security;
revoke all on foreverlink_private.worker_runs from public,anon,authenticated,service_role;

create function foreverlink_private.invoke_worker() returns bigint
language plpgsql security definer set search_path='' as $$
declare request_id bigint;
begin
 select net.http_post(
   url:=(select decrypted_secret from vault.decrypted_secrets where name='foreverlink_project_url')||'/functions/v1/foreverlink-api/internal/jobs',
   headers:=jsonb_build_object('Content-Type','application/json','Authorization','Bearer '||(select decrypted_secret from vault.decrypted_secrets where name='foreverlink_worker_token')),
   body:='{}'::jsonb,timeout_milliseconds:=120000
 ) into request_id;
 insert into foreverlink_private.worker_runs(request_id) values(request_id);
 -- This log contains request IDs only, never credentials or customer content.
 delete from foreverlink_private.worker_runs where requested_at<now()-interval '30 days';
 delete from foreverlink_private.migration_backups where created_at<now()-interval '30 days';
 return request_id;
end $$;
revoke all on function foreverlink_private.invoke_worker() from public,anon,authenticated,service_role;
select cron.schedule('foreverlink-worker','*/5 * * * *','select foreverlink_private.invoke_worker()');

create function public.fl_operations(p_action text,p_actor uuid default null,p_payload jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
declare is_admin boolean:=false; result jsonb;
begin
 if jsonb_typeof(p_payload) is distinct from 'object' then raise exception using errcode='P0001',message='Invalid request.'; end if;
 if p_action='worker.authorize' then
   return jsonb_build_object('authorized',p_actor is null and exists(select 1 from foreverlink_private.worker_credentials where token_hash=p_payload->>'_worker_hash'));
 end if;
 select exists(select 1 from foreverlink_private.admin_users a join auth.users u on u.id=a.user_id where a.user_id=p_actor and a.enabled and u.email_confirmed_at is not null and u.email is not null and not coalesce(u.is_anonymous,false)) into is_admin;
 if not is_admin then raise exception using errcode='P0001',message='Administrator access is required.'; end if;
 if p_action='admin.operations' then
   return jsonb_build_object(
     'jobs',coalesce((select jsonb_agg(to_jsonb(q)) from (select id,kind,order_id,status,attempts,max_attempts,available_at,lease_until,last_error,created_at,finished_at from foreverlink_private.jobs order by created_at desc limit 200) q),'[]'),
     'delivery_attempts',coalesce((select jsonb_agg(to_jsonb(q)) from (select id,order_id,channel,purpose,status,provider_reference,accepted_at,created_at from foreverlink_private.delivery_attempts order by created_at desc limit 100) q),'[]'),
     'settings',(select jsonb_build_object('busy_period',busy_period,'registered_free_enabled',registered_free_enabled) from foreverlink_private.settings where singleton),
     'counters',jsonb_build_object('failed',(select count(*) from foreverlink_private.jobs where status='failed'),'blocked',(select count(*) from foreverlink_private.jobs where status in ('awaiting_configuration','awaiting_implementation')),'overdue',(select count(*) from foreverlink_private.jobs where status='pending' and available_at<now()-interval '15 minutes')),
     'worker_runs',coalesce((select jsonb_agg(to_jsonb(q)) from (select r.requested_at,r.request_id,h.status_code,h.timed_out from foreverlink_private.worker_runs r left join net._http_response h on h.id=r.request_id order by r.requested_at desc limit 12) q),'[]')
   );
 elsif p_action='admin.settings.update' then
   if p_payload-array['busy_period','registered_free_enabled']<>'{}'::jsonb or (p_payload?'busy_period' and jsonb_typeof(p_payload->'busy_period')<>'boolean') or (p_payload?'registered_free_enabled' and jsonb_typeof(p_payload->'registered_free_enabled')<>'boolean') then raise exception using errcode='P0001',message='Invalid operational settings.'; end if;
   if p_payload->'registered_free_enabled'='true'::jsonb then raise exception using errcode='P0001',message='Free gift creation cannot open before the renderer and delivery integrations are available.'; end if;
   update foreverlink_private.settings set busy_period=case when p_payload?'busy_period' then (p_payload->>'busy_period')::boolean else busy_period end,registered_free_enabled=false where singleton;
   insert into foreverlink_private.admin_activity(actor_id,action,target_id,details) values(p_actor,p_action,'settings',p_payload);
   return jsonb_build_object('settings',(select jsonb_build_object('busy_period',busy_period,'registered_free_enabled',registered_free_enabled) from foreverlink_private.settings where singleton));
 end if;
 raise exception using errcode='P0001',message='Unknown operational action.';
end $$;
revoke all on function public.fl_operations(text,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.fl_operations(text,uuid,jsonb) to service_role;

-- Referencing-side indexes for real operational access paths and account cleanup.
create index if not exists fl_uploads_uploaded_by on foreverlink_private.uploads(uploaded_by);
create index if not exists fl_custom_customer on foreverlink_private.custom_tickets(customer_id,created_at desc);
create index if not exists fl_custom_approval_actor on foreverlink_private.custom_tickets(approval_recorded_by);
create index if not exists fl_jobs_order on foreverlink_private.jobs(order_id);
create index if not exists fl_delivery_order on foreverlink_private.delivery_attempts(order_id,created_at desc);
create index if not exists fl_transfer_order on foreverlink_private.order_transfer_codes(order_id,state);
create index if not exists fl_free_subject_date on foreverlink_private.free_reservations(subject_id,request_date,status);
create index if not exists fl_support_customer on foreverlink_private.support_requests(customer_id,created_at desc);
create index if not exists fl_history_owner_previous on foreverlink_private.order_ownership_events(previous_owner_id);
create index if not exists fl_history_owner_new on foreverlink_private.order_ownership_events(new_owner_id);
create index if not exists fl_history_owner_actor on foreverlink_private.order_ownership_events(actor_id);
create index if not exists fl_activity_actor on foreverlink_private.admin_activity(actor_id,created_at desc);
