-- pg_net's extension defaults grant browser roles access to its request queue.
-- This project's queue can contain the private worker Authorization header.
-- Only the postgres-owned scheduler/definer functions may use these internals.
revoke all on schema net from public,anon,authenticated,service_role;
revoke all on all tables in schema net from public,anon,authenticated,service_role;
revoke all on all sequences in schema net from public,anon,authenticated,service_role;
revoke all on all functions in schema net from public,anon,authenticated,service_role;
revoke all on schema cron from public,anon,authenticated,service_role;
revoke all on all tables in schema cron from public,anon,authenticated,service_role;
revoke all on all sequences in schema cron from public,anon,authenticated,service_role;
revoke all on all functions in schema cron from public,anon,authenticated,service_role;
