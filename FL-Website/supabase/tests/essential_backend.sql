-- Historical migration-stage checks. Current production verification uses production_*.sql.
-- Behavioral acceptance tests. Run as database owner after both migrations.
-- All synthetic Auth users, privileges and business records roll back.
begin;
create function pg_temp.fl_assert(ok boolean, message text) returns void
language plpgsql as $$ begin if ok is distinct from true then raise exception 'FAIL: %', message; end if; end $$;
create function pg_temp.fl_reject(action text, actor uuid, payload jsonb) returns void
language plpgsql as $$ begin
  begin
    perform public.fl_backend(action, actor, payload);
  exception when sqlstate 'P0001' then return;
  end;
  raise exception 'FAIL: unexpectedly accepted %', action;
end $$;

insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, is_anonymous, created_at, updated_at)
values
('f2000000-0000-4000-8000-000000000001','00000000-0000-0000-0000-000000000000','authenticated','authenticated','fl-backend-a@example.invalid',now(),'{"provider":"email","providers":["email"]}','{}',false,now(),now()),
('f2000000-0000-4000-8000-000000000002','00000000-0000-0000-0000-000000000000','authenticated','authenticated','fl-backend-b@example.invalid',now(),'{"provider":"email","providers":["email"]}','{}',false,now(),now()),
('f2000000-0000-4000-8000-000000000003','00000000-0000-0000-0000-000000000000','authenticated','authenticated','fl-backend-unverified@example.invalid',null,'{"provider":"email","providers":["email"]}','{}',false,now(),now()),
('f2000000-0000-4000-8000-000000000004','00000000-0000-0000-0000-000000000000','authenticated','authenticated','fl-backend-admin@example.invalid',now(),'{"provider":"email","providers":["email"]}','{}',false,now(),now());

select pg_temp.fl_assert(not has_function_privilege('anon','public.fl_backend(text,uuid,jsonb)','EXECUTE'), 'anon RPC denied');
select pg_temp.fl_assert(not has_function_privilege('authenticated','public.fl_backend(text,uuid,jsonb)','EXECUTE'), 'customer RPC denied');
select pg_temp.fl_assert(has_function_privilege('service_role','public.fl_backend(text,uuid,jsonb)','EXECUTE'), 'service RPC allowed');
select pg_temp.fl_assert(not exists (
  select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace
  where n.nspname='foreverlink_private' and c.relkind='r'
    and (not c.relrowsecurity or has_table_privilege('anon',c.oid,'SELECT') or has_table_privilege('authenticated',c.oid,'SELECT')
      or has_table_privilege('authenticated',c.oid,'INSERT') or has_table_privilege('authenticated',c.oid,'UPDATE') or has_table_privilege('authenticated',c.oid,'DELETE'))
), 'all private tables use RLS without client grants');

-- Test administrator replaces the configured role only inside this rollback transaction.
delete from foreverlink_private.admin_users;
insert into foreverlink_private.admin_users (user_id) values ('f2000000-0000-4000-8000-000000000004');

do $$
declare
  a uuid := 'f2000000-0000-4000-8000-000000000001';
  b uuid := 'f2000000-0000-4000-8000-000000000002';
  admin_id uuid := 'f2000000-0000-4000-8000-000000000004';
  result jsonb; again jsonb; test_order_id uuid; test_payment_id uuid; test_ticket_id uuid; test_cancelled_id uuid; test_free_id uuid;
  original_price bigint; i integer;
begin
  result := public.fl_backend('catalog.list',null,'{}');
  perform pg_temp.fl_assert(jsonb_array_length(result->'products') >= 5, 'catalogue seeded');
  perform pg_temp.fl_assert((select count(*) from jsonb_array_elements(result->'products') p where p->>'id' in ('xxx1','xxx2') and p->>'currency'='INR' and (p->>'price_minor')::int=6900)=2, 'approved prices');
  perform pg_temp.fl_assert(public.fl_backend('admin.status',a,'{}') = '{"is_admin":false}'::jsonb, 'ordinary actor not admin');
  perform pg_temp.fl_reject('admin.overview',a,'{}');
  perform pg_temp.fl_reject('orders.list',null,'{}');
  perform pg_temp.fl_reject('orders.list','f2000000-0000-4000-8000-000000000003','{}');
  perform pg_temp.fl_reject('checkout.create',null,'{"product_id":"xxx1","request_key":"guest-paid-test","delivery":{"email":"buyer@example.invalid"},"personalization":{"recipient":"B","sender":"A","message":"Hello"},"_guest_hash":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"}');
  perform pg_temp.fl_reject('checkout.create',null,'{"product_id":"xxx3","request_key":"guest-free-test","delivery":{"email":"buyer@example.invalid"},"personalization":{"recipient":"B","sender":"A","message":"Hello"},"_guest_hash":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"}');
  perform pg_temp.fl_reject('checkout.create',a,'{"product_id":"xxx1","request_key":"missing-contact","delivery":{},"personalization":{"recipient":"B","sender":"A","message":"Hello"}}');
  result := public.fl_backend('checkout.create',a,'{"product_id":"xxx1","request_key":"backend-order-test","delivery":{"email":"buyer@example.invalid"},"personalization":{"recipient":"B","sender":"A","message":"Private message"},"_pin_hash":"pbkdf2-test-secret"}');
  test_order_id := (result->'order'->>'id')::uuid;
  perform pg_temp.fl_assert((result->'order'->>'amount_minor')::int=6900, 'server price snapshot');
  perform pg_temp.fl_assert(not (result->'order' ? 'personalization') and not (result->'order' ? 'pin_hash') and not (result->'order' ? 'artifact_url'), 'checkout projection no secrets or unreleased artifact');
  again := public.fl_backend('checkout.create',a,'{"product_id":"xxx1","request_key":"backend-order-test","delivery":{"email":"buyer@example.invalid"},"personalization":{"recipient":"B","sender":"A","message":"Private message"},"_pin_hash":"pbkdf2-test-secret"}');
  perform pg_temp.fl_assert(again->'order'->>'id'=test_order_id::text, 'checkout idempotent');
  perform pg_temp.fl_reject('checkout.status',b,jsonb_build_object('order_id',test_order_id));
  perform pg_temp.fl_reject('orders.get',b,jsonb_build_object('order_id',test_order_id));
  perform pg_temp.fl_reject('payment.prepare',b,jsonb_build_object('order_id',test_order_id));
  result := public.fl_backend('payment.prepare',a,jsonb_build_object('order_id',test_order_id));
  test_payment_id := (result->'payment'->>'id')::uuid;
  perform pg_temp.fl_assert((result->'payment'->>'amount_minor')::int=6900, 'payment authoritative amount');
  perform public.fl_backend('payment.attach',null,jsonb_build_object('payment_id',test_payment_id,'provider_order_id','order_fl_backend_test_1'));
  perform pg_temp.fl_reject('payment.attach',null,jsonb_build_object('payment_id',test_payment_id,'provider_order_id','order_different'));
  perform pg_temp.fl_reject('payment.record',null,'{"provider_event_id":"evt-wrong-amount","provider_order_id":"order_fl_backend_test_1","provider_payment_id":"pay_fl_backend_test_1","amount_minor":1,"currency":"INR","status":"captured"}');
  result := public.fl_backend('payment.record',null,'{"provider_event_id":"evt-fl-backend-1","provider_order_id":"order_fl_backend_test_1","provider_payment_id":"pay_fl_backend_test_1","amount_minor":6900,"currency":"INR","status":"captured"}');
  perform pg_temp.fl_assert(result->'order'->>'status'='PAID' and result->'order'->>'ready_at' is null and result->'order'->>'delivered_at' is null, 'captured is not readiness or delivery');
  perform public.fl_backend('payment.record',null,'{"provider_event_id":"evt-fl-backend-1","provider_order_id":"order_fl_backend_test_1","provider_payment_id":"pay_fl_backend_test_1","amount_minor":6900,"currency":"INR","status":"captured"}');
  perform public.fl_backend('payment.record',null,'{"provider_event_id":"evt-fl-backend-duplicate-payment","provider_order_id":"order_fl_backend_test_1","provider_payment_id":"pay_fl_backend_test_1","amount_minor":6900,"currency":"INR","status":"captured"}');
  perform pg_temp.fl_assert((select count(*) from foreverlink_private.jobs where dedupe_key='payment-confirmed:'||test_payment_id::text)=1, 'confirmation outbox exactly one');
  perform pg_temp.fl_assert((select count(*) from foreverlink_private.jobs where dedupe_key='fulfilment:'||test_order_id::text)=1, 'fulfilment job exactly one');
  result := public.fl_backend('payment.prepare',a,jsonb_build_object('order_id',test_order_id));
  perform pg_temp.fl_assert(result->'payment'->>'provider_order_id'='order_fl_backend_test_1' and result->'payment'->>'status'='captured', 'prepare returns captured intent');
  perform public.fl_backend('admin.catalog.update',admin_id,'{"product_id":"xxx1","price_minor":7900}');
  perform pg_temp.fl_assert((select amount_minor from foreverlink_private.orders where id=test_order_id)=6900, 'catalogue change preserves paid snapshot');
  perform pg_temp.fl_reject('payment.record',null,'{"provider_event_id":"evt-fl-backend-1","provider_order_id":"order_fl_backend_test_1","provider_payment_id":"pay_fl_backend_test_1","amount_minor":6900,"currency":"INR","status":"failed"}');
  perform public.fl_backend('payment.record',null,'{"provider_event_id":"evt-fl-backend-late-fail","provider_order_id":"order_fl_backend_test_1","provider_payment_id":"pay_fl_backend_test_1","amount_minor":6900,"currency":"INR","status":"failed"}');
  perform pg_temp.fl_assert((select status from foreverlink_private.payments where id=test_payment_id)='captured','late failure does not regress capture');

  -- Ownership alone does not expose the original buyer's money or contacts.
  update foreverlink_private.orders set current_owner_id=b where id=test_order_id;
  result := public.fl_backend('orders.get',b,jsonb_build_object('order_id',test_order_id));
  perform pg_temp.fl_assert(jsonb_array_length(result->'payments')=0 and result->'order'->>'amount_minor' is null and not (result->'order' ? 'delivery'), 'transferee gets no purchaser finances/contacts');
  result := public.fl_backend('orders.get',a,jsonb_build_object('order_id',test_order_id));
  perform pg_temp.fl_assert(jsonb_array_length(result->'payments')=1 and not (result->'order' ? 'artifact_url'), 'payer retains own record without gift access');

  result := public.fl_backend('custom.create',a,'{"request_key":"backend-custom-1","terms_version":"2026-11-v1","accepted":true}');
  test_ticket_id := (result->'ticket'->>'id')::uuid;
  perform pg_temp.fl_assert(result->>'username' is not null,'custom returns generated account reference');
  perform pg_temp.fl_reject('admin.custom.start',admin_id,jsonb_build_object('ticket_id',test_ticket_id));
  perform pg_temp.fl_reject('custom.cancel',b,jsonb_build_object('ticket_id',test_ticket_id,'reason','Other customer'));
  result := public.fl_backend('admin.custom.quote',admin_id,jsonb_build_object('ticket_id',test_ticket_id,'scope','Agreed work','revision_terms','As agreed','amount_minor',12345,'currency','INR'));
  test_order_id := (result->'ticket'->>'order_id')::uuid;
  perform pg_temp.fl_assert(test_order_id is not null,'quote creates associated order');
  result := public.fl_backend('payment.prepare',a,jsonb_build_object('order_id',test_order_id));
  test_payment_id := (result->'payment'->>'id')::uuid;
  perform pg_temp.fl_reject('admin.custom.quote',admin_id,jsonb_build_object('ticket_id',test_ticket_id,'scope','Changed while creating provider order','revision_terms','Changed','amount_minor',1,'currency','INR'));
  perform pg_temp.fl_assert((select amount_minor from foreverlink_private.orders where id=test_order_id)=12345 and (select amount_minor from foreverlink_private.payments where id=test_payment_id)=12345, 'quote frozen as soon as payment intent exists, before provider attachment');
  perform public.fl_backend('payment.attach',null,jsonb_build_object('payment_id',test_payment_id,'provider_order_id','order_fl_backend_custom_1'));
  perform public.fl_backend('payment.record',null,'{"provider_event_id":"evt-custom-paid-1","provider_order_id":"order_fl_backend_custom_1","provider_payment_id":"pay_fl_backend_custom_1","amount_minor":12345,"currency":"INR","status":"captured"}');
  perform pg_temp.fl_reject('admin.custom.quote',admin_id,jsonb_build_object('ticket_id',test_ticket_id,'scope','Changed','revision_terms','Changed','amount_minor',1,'currency','INR'));
  result := public.fl_backend('custom.cancel',a,jsonb_build_object('ticket_id',test_ticket_id,'reason','Before design'));
  perform pg_temp.fl_assert(result->'ticket'->>'status'='CANCELLATION_PENDING' and result->'ticket'->>'refund_entitlement'='FULL','pre-design request locks entitlement');
  perform pg_temp.fl_reject('admin.custom.start',admin_id,jsonb_build_object('ticket_id',test_ticket_id));
  perform pg_temp.fl_reject('admin.custom.release',admin_id,jsonb_build_object('ticket_id',test_ticket_id));
  perform pg_temp.fl_reject('payment.refund',null,'{"provider_event_id":"evt-unsolicited-refund","provider_order_id":"order_fl_backend_test_1","provider_payment_id":"pay_fl_backend_test_1","provider_refund_id":"rfnd_fl_backend_unrequested","amount_minor":6900,"currency":"INR","status":"processed"}');
  perform public.fl_backend('payment.refund',null,'{"provider_event_id":"evt-custom-refund-1","provider_order_id":"order_fl_backend_custom_1","provider_payment_id":"pay_fl_backend_custom_1","provider_refund_id":"rfnd_fl_backend_custom_1","amount_minor":12345,"currency":"INR","status":"processed"}');
  perform public.fl_backend('payment.refund',null,'{"provider_event_id":"evt-custom-refund-1","provider_order_id":"order_fl_backend_custom_1","provider_payment_id":"pay_fl_backend_custom_1","provider_refund_id":"rfnd_fl_backend_custom_1","amount_minor":12345,"currency":"INR","status":"processed"}');
  perform pg_temp.fl_assert((select count(*) from foreverlink_private.refunds where provider_refund_id='rfnd_fl_backend_custom_1' and status='processed')=1, 'confirmed refund idempotent');

  -- A separately paid ticket can start and release, but never before approval.
  result := public.fl_backend('custom.create',a,'{"request_key":"backend-custom-2","terms_version":"2026-11-v1","accepted":true}');
  test_ticket_id := (result->'ticket'->>'id')::uuid;
  result := public.fl_backend('admin.custom.quote',admin_id,jsonb_build_object('ticket_id',test_ticket_id,'scope','Second work','revision_terms','Agreed','amount_minor',10000,'currency','INR'));
  test_order_id := (result->'ticket'->>'order_id')::uuid;
  result := public.fl_backend('payment.prepare',a,jsonb_build_object('order_id',test_order_id));
  test_payment_id := (result->'payment'->>'id')::uuid;
  perform public.fl_backend('payment.attach',null,jsonb_build_object('payment_id',test_payment_id,'provider_order_id','order_fl_backend_custom_2'));
  perform public.fl_backend('payment.record',null,'{"provider_event_id":"evt-custom-paid-2","provider_order_id":"order_fl_backend_custom_2","provider_payment_id":"pay_fl_backend_custom_2","amount_minor":10000,"currency":"INR","status":"captured"}');
  perform public.fl_backend('admin.custom.start',admin_id,jsonb_build_object('ticket_id',test_ticket_id));
  perform pg_temp.fl_reject('custom.cancel',a,jsonb_build_object('ticket_id',test_ticket_id,'reason','After start goes to support'));
  perform pg_temp.fl_reject('admin.custom.release',admin_id,jsonb_build_object('ticket_id',test_ticket_id));
  perform public.fl_backend('admin.custom.approve',admin_id,jsonb_build_object('ticket_id',test_ticket_id,'approval_note','Customer approved final artifact on WhatsApp'));
  perform pg_temp.fl_reject('admin.custom.attach',admin_id,jsonb_build_object('ticket_id',test_ticket_id,'artifact_url','http://unsafe.example/gift'));
  result := public.fl_backend('admin.custom.attach',admin_id,jsonb_build_object('ticket_id',test_ticket_id,'artifact_url','https://valentine-edition.foreverlink.online/actual-test-artifact'));
  perform pg_temp.fl_assert(not (result->'ticket' ? 'artifact_url'),'attached artifact hidden before release');
  perform pg_temp.fl_reject('admin.custom.release',admin_id,jsonb_build_object('ticket_id',test_ticket_id));
  perform public.fl_backend('custom.notifications.update',a,jsonb_build_object('ticket_id',test_ticket_id,'channels','[]'::jsonb,'delivery','{}'::jsonb));
  result := public.fl_backend('admin.custom.release',admin_id,jsonb_build_object('ticket_id',test_ticket_id));
  perform pg_temp.fl_assert(result->'ticket'->>'status'='READY' and result->'ticket'->>'artifact_url' is not null,'custom release enables access');
  perform pg_temp.fl_assert((select expires_at=ready_at+interval '6 months' and delivered_at is null from foreverlink_private.orders where id=test_order_id),'custom hosting starts at release without fake delivered dispatch');
  perform pg_temp.fl_reject('admin.custom.attach',admin_id,jsonb_build_object('ticket_id',test_ticket_id,'artifact_url','https://valentine-edition.foreverlink.online/unapproved-update'));

  -- Free requests reserve slots only when explicitly enabled for signed-in users.
  perform pg_temp.fl_reject('checkout.create',a,'{"product_id":"xxx3","request_key":"free-gated","delivery":{"email":"buyer@example.invalid"},"personalization":{"recipient":"B","sender":"A","message":"Hello"}}');
  update foreverlink_private.settings set registered_free_enabled=true;
  for i in 1..3 loop
    result := public.fl_backend('checkout.create',a,jsonb_build_object('product_id','xxx3','request_key','free-test-'||i,'delivery',jsonb_build_object('email','buyer@example.invalid'),'personalization',jsonb_build_object('recipient','B','sender','A','message','Hello')));
    test_free_id := (result->'order'->>'id')::uuid;
  end loop;
  perform pg_temp.fl_assert((select count(*) from foreverlink_private.free_reservations where subject_id=a and request_date=(now() at time zone 'Asia/Kolkata')::date and status='reserved')=3,'India date reservations not consumption');
  update foreverlink_private.settings set busy_period=true;
  perform pg_temp.fl_reject('checkout.create',a,'{"product_id":"xxx3","request_key":"free-too-many","delivery":{"email":"buyer@example.invalid"},"personalization":{"recipient":"B","sender":"A","message":"Hello"}}');
  perform pg_temp.fl_assert((select count(*) from foreverlink_private.free_reservations where subject_id=a)=3,'busy reduction preserves accepted slots');
  delete from foreverlink_private.orders where id=test_free_id;
  perform pg_temp.fl_assert((select count(*) from foreverlink_private.free_reservations where subject_id=a)=3,'allowance ledger survives free deletion');

  perform pg_temp.fl_reject('support.create',null,'{"request_key":"support-denied","subject":"Help","message":"Guest support stays on WhatsApp"}');
  result := public.fl_backend('support.create',a,'{"request_key":"support-test-1","subject":"Payment help","message":"Please review my order","email":"guest@example.invalid","_guest_hash":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"}');
  perform pg_temp.fl_assert(result ? 'reference' and not (result ? 'message'),'support returns only reference');
  result := public.fl_backend('orders.list',b,'{}');
  perform pg_temp.fl_assert(jsonb_array_length(result->'payments')=0 and jsonb_array_length(result->'tickets')=0,'cross user list isolated');
  for i in 1..30 loop
    perform public.fl_backend('support.create',b,jsonb_build_object('request_key','throttle-support-'||i,'subject','Help','message','Verified support request'));
  end loop;
  perform pg_temp.fl_reject('support.create',b,'{"request_key":"throttle-over-budget","subject":"Help","message":"Too many"}');
  perform public.fl_backend('support.create',b,'{"request_key":"throttle-support-1","subject":"Help","message":"Verified support request"}');
  result := public.fl_backend('admin.overview',admin_id,'{}');
  perform pg_temp.fl_assert(not (result::text like '%pbkdf2-test-secret%') and not (result::text like '%Private message%') and not (result::text like '%aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa%'),'admin overview no raw personalization/capabilities/PIN');
  result := public.fl_backend('jobs.claim',null,'{"limit":10}');
  perform pg_temp.fl_assert(not exists (select 1 from jsonb_array_elements(result->'jobs') j where j->>'kind'='artifact.fulfil'), 'unimplemented fulfilment never leased');
end $$;

rollback;
select 'PASS: private RPC/RLS, authoritative snapshots, role isolation, payments/events, cancellation/start lock, release gates and free reservations' as result;
