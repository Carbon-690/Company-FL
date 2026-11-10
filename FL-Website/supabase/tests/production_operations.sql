-- Worker credential checks do not expose any real token and roll back entirely.
begin;
create function pg_temp.ops_assert(ok boolean,label text) returns void language plpgsql as $$begin if ok is distinct from true then raise exception 'ASSERTION FAILED: %',label; end if;end$$;
select pg_temp.ops_assert(not has_function_privilege('anon','public.fl_worker_authorize(text,uuid,jsonb)','EXECUTE'),'anonymous worker authorization denied');
select pg_temp.ops_assert(not has_function_privilege('authenticated','public.fl_worker_authorize(text,uuid,jsonb)','EXECUTE'),'browser cannot consume worker credentials');
select pg_temp.ops_assert(not has_table_privilege('authenticated','vault.decrypted_secrets','SELECT'),'Vault inaccessible to browser roles');
update foreverlink_private.worker_credentials set token_hash=encode(extensions.digest('synthetic-rollback-worker','sha256'),'hex'),expires_at=clock_timestamp()+interval '2 minutes',consumed_at=null where singleton;
select pg_temp.ops_assert((public.fl_worker_authorize('worker.authorize',null,jsonb_build_object('_worker_hash',encode(extensions.digest('synthetic-rollback-worker','sha256'),'hex')))->>'authorized')::boolean,'fresh credential works');
select pg_temp.ops_assert(not (public.fl_worker_authorize('worker.authorize',null,jsonb_build_object('_worker_hash',encode(extensions.digest('synthetic-rollback-worker','sha256'),'hex')))->>'authorized')::boolean,'credential cannot be reused');
update foreverlink_private.worker_credentials set consumed_at=null,expires_at=clock_timestamp()-interval '1 second' where singleton;
select pg_temp.ops_assert(not (public.fl_worker_authorize('worker.authorize',null,jsonb_build_object('_worker_hash',encode(extensions.digest('synthetic-rollback-worker','sha256'),'hex')))->>'authorized')::boolean,'expired credential denied');
rollback;
