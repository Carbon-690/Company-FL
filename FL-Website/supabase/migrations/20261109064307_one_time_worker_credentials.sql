-- Supabase owns pg_net internals, and postgres cannot revoke its PUBLIC grants.
-- Keep net outside the Data API, and limit queued credentials to a single use
-- with a two-minute lifetime. No permanent worker credential traverses pg_net.
alter table foreverlink_private.worker_credentials add column expires_at timestamptz not null default now();
alter table foreverlink_private.worker_credentials add column consumed_at timestamptz;
create function public.fl_worker_authorize(p_action text,p_actor uuid default null,p_payload jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
begin
 if p_action is distinct from 'worker.authorize' or p_actor is not null then return jsonb_build_object('authorized',false); end if;
 update foreverlink_private.worker_credentials set consumed_at=clock_timestamp()
 where singleton and token_hash=p_payload->>'_worker_hash' and expires_at>clock_timestamp() and consumed_at is null;
 return jsonb_build_object('authorized',found);
end $$;
revoke all on function public.fl_worker_authorize(text,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.fl_worker_authorize(text,uuid,jsonb) to service_role;
create or replace function foreverlink_private.invoke_worker() returns bigint
language plpgsql security definer set search_path='' as $$
declare request_id bigint; token text;
begin
 perform pg_advisory_xact_lock(hashtextextended('foreverlink-worker-invocation',0));
 token:=encode(extensions.gen_random_bytes(32),'hex');
 perform vault.update_secret((select id from vault.secrets where name='foreverlink_worker_token'),token);
 update foreverlink_private.worker_credentials set token_hash=encode(extensions.digest(token,'sha256'),'hex'),rotated_at=clock_timestamp(),expires_at=clock_timestamp()+interval '2 minutes',consumed_at=null where singleton;
 select net.http_post(
   url:=(select decrypted_secret from vault.decrypted_secrets where name='foreverlink_project_url')||'/functions/v1/foreverlink-api/internal/jobs',
   headers:=jsonb_build_object('Content-Type','application/json','Authorization','Bearer '||token),
   body:='{}'::jsonb,timeout_milliseconds:=120000
 ) into request_id;
 insert into foreverlink_private.worker_runs(request_id) values(request_id);
 delete from foreverlink_private.worker_runs where requested_at<now()-interval '30 days';
 delete from foreverlink_private.migration_backups where created_at<now()-interval '30 days';
 return request_id;
end $$;
revoke all on function foreverlink_private.invoke_worker() from public,anon,authenticated,service_role;
