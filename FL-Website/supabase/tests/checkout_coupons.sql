-- Synthetic coupon and payment evidence. All fixtures are rolled back.
begin;

create function pg_temp.assert_coupon(ok boolean, label text) returns void language plpgsql as $$
begin
  if ok is distinct from true then raise exception 'Assertion failed: %',label; end if;
end $$;

create function pg_temp.reject_coupon(action text, actor uuid, payload jsonb, label text) returns void language plpgsql as $$
begin
  begin
    perform public.fl_coupon(action,actor,payload);
  exception when sqlstate 'P0001' then return;
  end;
  raise exception 'Expected coupon denial: %',label;
end $$;

create function pg_temp.listed_coupon(result jsonb, code text) returns jsonb language sql as $$
  select item from jsonb_array_elements(result->'coupons') item where item->>'code'=code;
$$;

insert into auth.users(id,instance_id,aud,role,email,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,is_anonymous)
values
 ('f4990000-0000-4000-8000-000000000001','00000000-0000-0000-0000-000000000000','authenticated','authenticated','coupon-admin@example.invalid',now(),'{}','{}',false),
 ('f4990000-0000-4000-8000-000000000002','00000000-0000-0000-0000-000000000000','authenticated','authenticated','coupon-buyer@example.invalid',now(),'{}','{}',false),
 ('f4990000-0000-4000-8000-000000000003','00000000-0000-0000-0000-000000000000','authenticated','authenticated','coupon-other@example.invalid',now(),'{}','{}',false);
insert into foreverlink_private.admin_users(user_id) values ('f4990000-0000-4000-8000-000000000001');

create function pg_temp.coupon_order(buyer uuid, request_key text) returns uuid language plpgsql as $$
declare oid uuid;
begin
  oid:=(public.fl_production('orders.draft',buyer,jsonb_build_object(
    'product_id','xxx2','request_key',request_key,'delivery',jsonb_build_object('email','coupon-delivery@example.invalid')))#>>'{order,id}')::uuid;
  perform public.fl_production('personalizations.update',buyer,jsonb_build_object('order_id',oid,'schema_version',2,
    'data','{"recipient":"Synthetic","message":"Coupon fixture","music":[]}'::jsonb));
  perform public.fl_production('personalizations.lock',buyer,jsonb_build_object('order_id',oid));
  return oid;
end $$;

do $$
declare
  admin constant uuid:='f4990000-0000-4000-8000-000000000001';
  buyer constant uuid:='f4990000-0000-4000-8000-000000000002';
  other constant uuid:='f4990000-0000-4000-8000-000000000003';
  binding constant jsonb:='{"_mode":"live","_key_id":"rzp_live_fixture","_account_id":"acc_fixture"}';
  test_binding constant jsonb:='{"_mode":"test","_key_id":"rzp_test_fixture","_account_id":"acc_fixture"}';
  ten constant jsonb:='{"code":"SAVE10","product_id":"xxx2","discount_bps":1000,"redemption_limit":1}';
  preview_args constant jsonb:=jsonb_build_object('_mode','live','_client_hash',repeat('a',64),'code','SAVE10','product_id','xxx2');
  result jsonb; oid uuid; second_oid uuid; other_oid uuid; attempt_id uuid; claim text; args jsonb;
  evidence jsonb; zero uuid; test_oid uuid; coupon_id uuid;
begin
  perform pg_temp.reject_coupon('admin.coupons.create',buyer,ten,'regular buyer cannot create a code');
  perform public.fl_coupon('admin.coupons.create',admin,ten);
  perform pg_temp.reject_coupon('admin.coupons.create',admin,ten||'{"code":" save10 "}','case-insensitive duplicate');
  perform pg_temp.reject_coupon('coupons.quote',null,binding||'{"code":"SAVE10","product_id":"xxx2"}','guest cannot quote a code');
  perform pg_temp.reject_coupon('coupons.quote',buyer,binding||'{"code":"SAVE10","product_id":"xxx3"}','gift mismatch');
  result:=public.fl_coupon('coupons.quote',buyer,binding||'{"code":" save10 ","product_id":"xxx2"}');
  perform pg_temp.assert_coupon(result->'coupon' @> '{"code":"SAVE10","amount_minor":6210,"discount_minor":690}'::jsonb,'server computes 10 percent');
  perform pg_temp.assert_coupon(public.fl_coupon_preview('coupons.preview',null,preview_args)
    = jsonb_build_object('state','preview','coupon',result->'coupon'),'public preview matches verified quote');
  perform pg_temp.assert_coupon(not has_function_privilege('anon','public.fl_coupon_preview(text,uuid,jsonb)','EXECUTE')
    and not has_function_privilege('authenticated','public.fl_coupon_preview(text,uuid,jsonb)','EXECUTE')
    and has_function_privilege('service_role','public.fl_coupon_preview(text,uuid,jsonb)','EXECUTE'),'preview RPC is service-only');
  perform pg_temp.assert_coupon(public.fl_coupon_preview('coupons.preview',null,preview_args||'{"product_id":"xxx3"}')->>'state'='unavailable','preview denies the wrong gift');
  for i in 1..20 loop
    perform pg_temp.assert_coupon(public.fl_coupon_preview('coupons.preview',null,preview_args||jsonb_build_object(
      'code','INVALID','_client_hash',repeat('b',64)))->>'state'='unavailable','invalid preview returns a generic denial');
  end loop;
  perform pg_temp.assert_coupon(public.fl_coupon_preview('coupons.preview',null,preview_args||jsonb_build_object(
    '_client_hash',repeat('b',64)))->>'state'='rate_limited','failed lookups count against the client budget');
  perform pg_temp.assert_coupon(not exists(select 1 from foreverlink_private.orders where purchaser_id=buyer),
    'guest preview creates no orders');
  result:=public.fl_coupon('admin.coupons.list',admin,'{}');
  perform pg_temp.assert_coupon(pg_temp.listed_coupon(result,'SAVE10') @> '{"pending":0,"completed":0,"available":1}','preview and quote hold no slot');

  oid:=pg_temp.coupon_order(buyer,'coupon-first-draft');
  second_oid:=pg_temp.coupon_order(buyer,'coupon-second-draft');
  other_oid:=pg_temp.coupon_order(other,'coupon-other-draft');
  args:=binding||jsonb_build_object('order_id',oid,'code','SAVE10','original_amount_minor',6900,'amount_minor',6210);
  perform pg_temp.reject_coupon('coupons.start',buyer,args||'{"amount_minor":1}','wrong reviewed amount is refused');
  perform pg_temp.reject_coupon('coupons.start',other,args,'a different account cannot redeem on this order');
  result:=public.fl_coupon('coupons.start',buyer,args);
  attempt_id:=(result#>>'{attempt,id}')::uuid;
  claim:=result->>'claim_token';
  perform pg_temp.assert_coupon(result->>'state'='pending' and claim is not null,'first checkout reserves one setup claim');
  perform pg_temp.assert_coupon(public.fl_coupon_preview('coupons.preview',null,preview_args)='{"state":"depleted"}',
    'public preview sees exhausted availability without exposing usage counts');
  result:=public.fl_coupon('coupons.start',buyer,args);
  perform pg_temp.assert_coupon(result#>>'{attempt,id}'=attempt_id::text and result->>'claim_token' is null,'retry reuses reservation');
  begin
    perform public.fl_payment('payment.begin',buyer,binding||jsonb_build_object('order_id',oid));
    raise exception using errcode='P0002',message='Expected coupon reservation to block full-price payment.';
  exception when sqlstate 'P0001' then null;
  end;
  begin
    perform public.fl_production('orders.cancel',buyer,jsonb_build_object('order_id',oid));
    raise exception using errcode='P0002',message='Expected coupon reservation to block cancellation.';
  exception when sqlstate 'P0001' then null;
  end;
  perform pg_temp.reject_coupon('coupons.start',buyer,args||jsonb_build_object('order_id',second_oid),'same purchaser cannot hold another use');
  perform pg_temp.reject_coupon('coupons.start',other,args||jsonb_build_object('order_id',other_oid),'another purchaser cannot exceed cap');

  perform public.fl_coupon('coupons.attach',null,binding||jsonb_build_object('attempt_id',attempt_id,'claim_token',claim,
    'provider_link_id','plink_couponone','checkout_url','https://rzp.io/i/couponone'));
  result:=public.fl_coupon('coupons.status',buyer,binding||jsonb_build_object('order_id',oid));
  perform pg_temp.assert_coupon(result->>'refresh'='true','first customer status check may refresh Razorpay');
  result:=public.fl_coupon('coupons.status',buyer,binding||jsonb_build_object('order_id',oid));
  perform pg_temp.assert_coupon(result->>'state'='open' and not result?'refresh','repeat status check uses stored state');
  evidence:=binding||jsonb_build_object('attempt_id',attempt_id,'provider_link_id','plink_couponone',
    'provider_status','pending');
  perform public.fl_coupon('coupons.reconcile',null,evidence||'{"provider_status":"mismatch","provider_payment_id":"pay_mismatch"}');
  result:=public.fl_coupon('admin.coupons.list',admin,'{}');
  perform pg_temp.assert_coupon(result#>'{attention,0}' @> '{"kind":"mismatch","provider_payment_id":"pay_mismatch"}',
    'mismatched payment evidence is visible to Admin');
  perform public.fl_coupon('coupons.reconcile',null,evidence);
  perform pg_temp.reject_coupon('coupons.start',other,args||jsonb_build_object('order_id',other_oid),'uncertain payment holds capacity');
  perform pg_temp.reject_coupon('coupons.reconcile',null,evidence||'{"provider_status":"expired"}','premature expiry cannot free a slot');
  update foreverlink_private.coupon_attempts set expires_at=clock_timestamp()-interval '1 minute' where id=attempt_id;
  perform public.fl_coupon('coupons.reconcile',null,evidence||'{"provider_status":"expired"}');
  result:=public.fl_coupon('coupons.status',buyer,binding||jsonb_build_object('order_id',oid));
  perform pg_temp.assert_coupon(result->>'state'='expired','verified terminal expiry returns the slot');

  result:=public.fl_coupon('coupons.start',other,args||jsonb_build_object('order_id',other_oid));
  perform public.fl_coupon('coupons.attach',null,binding||jsonb_build_object('attempt_id',result#>>'{attempt,id}','claim_token',result->>'claim_token',
    'provider_link_id','plink_coupontwo','checkout_url','https://rzp.io/i/coupontwo'));
  evidence:=binding||jsonb_build_object('attempt_id',result#>>'{attempt,id}','provider_link_id','plink_coupontwo',
    'provider_status','captured','provider_payment_id','pay_coupontwo','provider_order_id','order_coupontwo',
    'provider_amount_minor',6210,'provider_currency','INR','event_id','coupon:fixture-paid');
  perform public.fl_coupon('coupons.reconcile',null,evidence);
  perform public.fl_coupon('coupons.reconcile',null,evidence);
  perform pg_temp.assert_coupon((select count(*)=1 from foreverlink_private.payments where order_id=other_oid
    and amount_minor=6210 and status='captured'),'verified payment records one discounted payment');
  perform pg_temp.assert_coupon((select amount_minor=6900 and paid_at is not null from foreverlink_private.orders where id=other_oid),
    'original price preserved');
  perform pg_temp.assert_coupon(exists(select 1 from foreverlink_private.jobs where order_id=other_oid and kind='notification.payment_confirmed'),
    'discounted payment queues the regular captured-payment message');
  perform public.fl_coupon('coupons.reconcile',null,evidence||jsonb_build_object('attempt_id',attempt_id,
    'provider_link_id','plink_couponone','provider_payment_id','pay_couponlate','provider_order_id','order_couponlate','event_id','coupon:fixture-late'));
  result:=public.fl_coupon('admin.coupons.list',admin,'{}');
  perform pg_temp.assert_coupon(pg_temp.listed_coupon(result,'SAVE10') @> '{"pending":0,"completed":1,"available":0,"needs_attention":1}',
    'unexpected late charge is reported without exceeding cap');

  test_oid:=pg_temp.coupon_order(other,'coupon-test-draft');
  result:=public.fl_coupon('coupons.start',other,args||test_binding||jsonb_build_object('order_id',test_oid));
  perform public.fl_coupon('coupons.attach',null,test_binding||jsonb_build_object('attempt_id',result#>>'{attempt,id}',
    'claim_token',result->>'claim_token','provider_link_id','plink_coupontest','checkout_url','https://rzp.io/i/coupontest'));
  evidence:=test_binding||jsonb_build_object('attempt_id',result#>>'{attempt,id}','provider_link_id','plink_coupontest',
    'provider_status','captured','provider_payment_id','pay_coupontest','provider_order_id','order_coupontest',
    'provider_amount_minor',6210,'provider_currency','INR','event_id','coupon:fixture-test');
  perform public.fl_coupon('coupons.reconcile',null,evidence);
  perform pg_temp.assert_coupon((select payment_mode='test' and paid_at is null and released_at is null
      from foreverlink_private.orders where id=test_oid)
    and not exists(select 1 from foreverlink_private.jobs where order_id=test_oid and kind='notification.payment_confirmed'),
    'provider test capture stays isolated from live fulfillment');
  result:=public.fl_coupon('admin.coupons.list',admin,test_binding);
  perform pg_temp.assert_coupon(pg_temp.listed_coupon(result,'SAVE10') @> '{"completed":1,"available":0,"needs_attention":0}',
    'test inventory is separate from live inventory');
  result:=public.fl_coupon('admin.coupons.list',admin,binding);
  perform pg_temp.assert_coupon(pg_temp.listed_coupon(result,'SAVE10') @> '{"completed":1,"available":0,"needs_attention":1}',
    'test capture leaves live coupon usage intact');

  result:=public.fl_coupon('admin.coupons.create',admin,'{"code":"SAVE40","product_id":null,"discount_bps":4000,"redemption_limit":25}');
  coupon_id:=(result->>'coupon_id')::uuid;
  result:=public.fl_coupon('coupons.quote',buyer,binding||'{"code":"SAVE40","product_id":"xxx2"}');
  perform pg_temp.assert_coupon(result->'coupon' @> '{"amount_minor":4140,"discount_minor":2760}','40 percent storewide discount');
  oid:=pg_temp.coupon_order(buyer,'coupon-storewide-draft');
  result:=public.fl_coupon('coupons.start',buyer,binding||jsonb_build_object('order_id',oid,'code','SAVE40',
    'original_amount_minor',6900,'amount_minor',4140));
  perform public.fl_coupon('coupons.attach',null,binding||jsonb_build_object('attempt_id',result#>>'{attempt,id}',
    'claim_token',result->>'claim_token','provider_link_id','plink_couponforty','checkout_url','https://rzp.io/i/couponforty'));
  perform public.fl_coupon('coupons.reconcile',null,binding||jsonb_build_object('attempt_id',result#>>'{attempt,id}',
    'provider_link_id','plink_couponforty','provider_status','captured','provider_payment_id','pay_couponforty',
    'provider_order_id','order_couponforty','provider_amount_minor',4140,'provider_currency','INR','event_id','coupon:fixture-forty'));
  perform pg_temp.assert_coupon(exists(select 1 from foreverlink_private.payments where order_id=oid
    and amount_minor=4140 and status='captured'),'40 percent paid total matches the reviewed amount');
  perform public.fl_coupon('admin.coupons.set_active',admin,jsonb_build_object('coupon_id',coupon_id,'active',false));
  perform pg_temp.reject_coupon('coupons.quote',buyer,binding||'{"code":"SAVE40","product_id":"xxx2"}','disabled code rejects new uses');

  perform public.fl_coupon('admin.coupons.create',admin,'{"code":"MINPAY","discount_bps":9856,"redemption_limit":1}');
  perform pg_temp.reject_coupon('admin.coupons.create',admin,'{"code":"TOOLOW","discount_bps":9857,"redemption_limit":1}', 'refuse unusable pricing before activation');
  result:=public.fl_coupon('coupons.quote',buyer,binding||'{"code":"MINPAY","product_id":"xxx2"}');
  perform pg_temp.assert_coupon(result#>>'{coupon,amount_minor}'='100','exactly ₹1 remains payable');
  perform pg_temp.reject_coupon('coupons.quote',buyer,binding||'{"code":"TOOLOW","product_id":"xxx2"}','amount below ₹1 is refused');

  perform public.fl_coupon('admin.coupons.create',admin,'{"code":"FREEGIFT","product_id":null,"discount_bps":10000,"redemption_limit":25}');
  perform pg_temp.assert_coupon(public.fl_coupon_preview('coupons.preview',null,preview_args||'{"code":"FREEGIFT"}')
    #>>'{coupon,amount_minor}'='0','guest preview prices full coverage in live mode');
  perform pg_temp.assert_coupon(public.fl_coupon_preview('coupons.preview',null,preview_args||'{"code":"FREEGIFT","_mode":"test"}')
    ->>'state'='unavailable','guest preview respects the no-payment Test Mode gate');
  zero:=pg_temp.coupon_order(buyer,'coupon-zero-draft');
  if to_regprocedure('foreverlink_private.gift_flow_due(uuid,text)') is not null then
    perform pg_temp.assert_coupon(not foreverlink_private.gift_flow_due(zero,'preparation')
      and not foreverlink_private.gift_flow_due(zero,'delivery'),'unsettled checkout opens neither window');
  end if;
  args:=binding||jsonb_build_object('order_id',zero,'code','FREEGIFT','original_amount_minor',6900,'amount_minor',0);
  result:=public.fl_coupon('coupons.start',buyer,args);
  perform pg_temp.assert_coupon(result->>'state'='confirmed','100 percent coupon confirms with no provider');
  perform public.fl_coupon('coupons.start',buyer,args);
  perform pg_temp.assert_coupon(not exists(select 1 from foreverlink_private.payments where order_id=zero)
    and not exists(select 1 from foreverlink_private.free_reservations where order_id=zero)
    and not exists(select 1 from foreverlink_private.jobs where order_id=zero and kind='notification.payment_confirmed')
    and exists(select 1 from foreverlink_private.jobs where order_id=zero and kind='artifact.fulfil' and status='pending'),'zero uses paid gift fulfillment with no financial or free-allowance records');
  result:=public.fl_production('checkout.resume',buyer,jsonb_build_object('order_id',zero));
  perform pg_temp.assert_coupon(result#>>'{order,coupon_confirmed_at}' is not null and result#>>'{order,hosting_months}'='6' and
    result#>>'{order,coupon,amount_minor}'='0','checkout projection shows zero confirmation and normal hosting');
  perform pg_temp.assert_coupon(foreverlink_private.hold_job_ready(zero)
    and foreverlink_private.gift_flow_due(zero,'delivery'),'confirmed full coupon is eligible without a wait');
  update foreverlink_private.coupon_attempts set redeemed_at=redeemed_at-interval '1 second' where order_id=zero;
  perform pg_temp.assert_coupon(not foreverlink_private.hold_job_ready(zero),'a timestamp without matching redemption cannot release a gift');
  update foreverlink_private.coupon_attempts set redeemed_at=(select coupon_confirmed_at from foreverlink_private.orders where id=zero) where order_id=zero;
  result:=public.fl_gift('gifts.prepare_internal',null,jsonb_build_object('order_id',zero));
  perform pg_temp.assert_coupon(result->>'released'='true' and (select expires_at=released_at+interval '6 months'
    from foreverlink_private.orders where id=zero),'100 percent coupon releases a gift with normal paid-product hosting');
  perform pg_temp.assert_coupon((select count(*)=1 and bool_and(available_at<=clock_timestamp())
    from foreverlink_private.jobs where order_id=zero and kind='notification.gift_ready'),
    'a full coupon queues one immediately available gift notification');
  perform pg_temp.assert_coupon(foreverlink_private.hold_job_ready(other_oid),'discounted capture needs no wait');
  result:=public.fl_gift('gifts.prepare_internal',null,jsonb_build_object('order_id',other_oid));
  perform pg_temp.assert_coupon(result->>'released'='true','discounted nonzero capture also releases the gift');
  perform pg_temp.assert_coupon(not has_function_privilege('authenticated','public.fl_coupon(text,uuid,jsonb)','EXECUTE'),
    'coupon database procedure is service-only');
end $$;

do $$
declare
  admin constant uuid:='f4990000-0000-4000-8000-000000000001';
  buyer constant uuid:='f4990000-0000-4000-8000-000000000002';
  other constant uuid:='f4990000-0000-4000-8000-000000000003';
  binding constant jsonb:='{"_mode":"live","_key_id":"rzp_live_fixture","_account_id":"acc_fixture"}';
  args constant jsonb:=binding||'{"product_id":"xxx2"}';
  preview constant jsonb:=args||jsonb_build_object('_client_hash',repeat('e',64));
  offer jsonb:='{"code":"PRIVATE49","discount_kind":"price","value_minor":4900,"account_limit":2,
    "redemption_limit":null,"product_ids":["xxx1","xxx2"],"audience":"selected",
    "customer_emails":["COUPON-buyer@example.invalid"],"notes":"Owner only"}';
  saved jsonb;
  result jsonb;
  oid uuid;
  second_oid uuid;
  original jsonb;
begin
  perform pg_temp.assert_coupon(not has_function_privilege('authenticated',
    'foreverlink_private.manage_coupon(text,uuid,jsonb)','EXECUTE'),'private helper is restricted');
  saved:=public.fl_coupon('admin.coupons.create',admin,offer);
  perform pg_temp.reject_coupon('admin.coupons.archive',other,saved||'{"archived":true}','archive restricted');
  perform pg_temp.reject_coupon('admin.coupons.update',other,saved||offer||'{"revision":1}','edit restricted');
  perform pg_temp.reject_coupon('coupons.quote',other,args||'{"code":"PRIVATE49"}','private customer mismatch');
  result:=public.fl_coupon('coupons.quote',buyer,args||'{"code":"PRIVATE49"}');
  perform pg_temp.assert_coupon(result#>>'{coupon,amount_minor}'='4900','selected customer fixed price');
  perform pg_temp.assert_coupon(public.fl_coupon_preview('coupons.preview',null,preview||'{"code":"PRIVATE49"}')
    =result||'{"state":"preview"}'::jsonb and not (result->'coupon' ?| array['notes','customer_emails','audience']),
    'preview only returns pricing');
  perform pg_temp.assert_coupon(public.fl_coupon('coupons.quote',buyer,args||'{"code":"PRIVATE49","product_id":"xxx1"}')
    #>>'{coupon,amount_minor}'='4900','both selected products qualify');
  oid:=pg_temp.coupon_order(buyer,'coupon-private-first');
  second_oid:=pg_temp.coupon_order(buyer,'coupon-private-next');
  original:=public.fl_coupon('coupons.start',buyer,binding||jsonb_build_object('order_id',oid,'code','PRIVATE49',
    'original_amount_minor',6900,'amount_minor',4900));
  perform public.fl_coupon('coupons.start',buyer,binding||jsonb_build_object('order_id',second_oid,'code','PRIVATE49',
    'original_amount_minor',6900,'amount_minor',4900));
  perform pg_temp.reject_coupon('coupons.quote',buyer,args||'{"code":"PRIVATE49"}','two reservations exhaust personal cap');
  perform pg_temp.reject_coupon('admin.coupons.update',admin,saved||offer||'{"revision":1,"redemption_limit":1}','do not shrink below holds');
  offer:=saved||'{"code":"PRIVATE49","revision":1,"discount_bps":5000,"cap_minor":1000,
    "categories":["love"],"redemption_limit":null,"account_limit":null,"minimum_minor":6500}';
  perform public.fl_coupon('admin.coupons.update',admin,offer);
  perform pg_temp.reject_coupon('admin.coupons.update',admin,offer,'stale edit');
  result:=public.fl_coupon('coupons.quote',buyer,args||'{"code":"PRIVATE49"}');
  perform pg_temp.assert_coupon(result#>>'{coupon,amount_minor}'='5900','percentage cap and unlimited per customer');
  perform pg_temp.assert_coupon(public.fl_coupon('coupons.status',buyer,binding||jsonb_build_object('order_id',oid))
    ->'coupon'=original->'coupon','previous price and rate survive edits');
  perform public.fl_coupon('admin.coupons.archive',admin,saved||'{"archived":true}');
  perform pg_temp.reject_coupon('coupons.quote',buyer,args||'{"code":"PRIVATE49"}','archive prevents new use');
  perform pg_temp.assert_coupon(public.fl_coupon('coupons.start',buyer,binding||jsonb_build_object('order_id',oid,'code','PRIVATE49',
    'original_amount_minor',6900,'amount_minor',4900))->'coupon'=original->'coupon','honor existing attempt after archive');
  perform public.fl_coupon('admin.coupons.archive',admin,saved||'{"archived":false}');
  perform pg_temp.reject_coupon('coupons.quote',buyer,args||'{"code":"PRIVATE49"}','restore leaves paused');
  perform pg_temp.reject_coupon('admin.coupons.delete',admin,saved||'{"revision":4}','paused cannot be deleted');
  perform public.fl_coupon('admin.coupons.archive',admin,saved||'{"archived":true}');
  perform pg_temp.reject_coupon('admin.coupons.delete',other,saved||'{"revision":5}','delete restricted');
  perform pg_temp.reject_coupon('admin.coupons.delete',admin,saved||'{"revision":3}','stale deletion after restore');
  perform public.fl_coupon('admin.coupons.delete',admin,saved||'{"revision":5}');
  result:=public.fl_coupon('admin.coupons.list',admin,binding);
  perform pg_temp.assert_coupon(pg_temp.listed_coupon(result,'PRIVATE49') is null
    and result#>>'{deleted_usage,pending}'='2','deleted coupon hidden but holds counted');
  perform pg_temp.assert_coupon(exists(select 1 from foreverlink_private.admin_activity
    where action='admin.coupons.delete' and actor_id=admin and target_id=saved->>'coupon_id'),'deletion audited');
  perform pg_temp.reject_coupon('admin.coupons.archive',admin,saved||'{"archived":false}','no restore after delete');
  perform pg_temp.reject_coupon('admin.coupons.create',admin,offer,'deleted code stays reserved');
  perform pg_temp.reject_coupon('coupons.quote',buyer,args||'{"code":"PRIVATE49"}','no new uses after delete');
  perform pg_temp.assert_coupon(public.fl_coupon('coupons.status',buyer,binding||jsonb_build_object('order_id',oid))
    ->'coupon'=original->'coupon','existing reservation survives deletion');

  offer:='{"code":"FIRST","discount_kind":"amount","value_minor":1000,"redemption_limit":10,"audience":"first"}';
  perform public.fl_coupon('admin.coupons.create',admin,offer);
  perform public.fl_coupon('admin.coupons.create',admin,offer||'{"code":"RETURN","audience":"returning"}');
  perform pg_temp.assert_coupon(public.fl_coupon('coupons.quote',admin,args||'{"code":"FIRST"}')
    #>>'{coupon,amount_minor}'='5900','first buyer amount off');
  perform pg_temp.reject_coupon('coupons.quote',admin,args||'{"code":"RETURN"}','no purchase yet');
  perform pg_temp.reject_coupon('coupons.quote',buyer,args||'{"code":"FIRST"}','prior paid order');
  perform pg_temp.assert_coupon(public.fl_coupon('coupons.quote',buyer,args||'{"code":"RETURN"}')
    #>>'{coupon,amount_minor}'='5900','returning buyer eligible');
  perform public.fl_coupon('admin.coupons.create',admin,offer||jsonb_build_object('code','FUTURE','starts_at',now()+interval '1 day'));
  perform pg_temp.reject_coupon('coupons.quote',admin,args||'{"code":"FUTURE"}','future code');
  perform pg_temp.assert_coupon(public.fl_coupon_preview('coupons.preview',null,preview||'{"code":"FUTURE"}')
    ->>'state'='unavailable','guest cannot apply future offer');
  update foreverlink_private.coupons set starts_at=null,ends_at=now()-interval '1 second' where code='FUTURE';
  perform pg_temp.reject_coupon('coupons.quote',admin,args||'{"code":"FUTURE"}','expired code');
  perform pg_temp.reject_coupon('admin.coupons.create',admin,offer||'{"code":"FREEACCIDENT","value_minor":6900}','no accidental zero');
  perform pg_temp.reject_coupon('admin.coupons.create',admin,offer||'{"code":"MISSING","product_ids":["no-such-gift"]}','bad scope');
  update foreverlink_private.products set price_minor=9900,categories=array['care'] where id='xxx1';
  perform public.fl_coupon('admin.coupons.create',admin,offer||'{"code":"MINIMUM","minimum_minor":9000}');
  perform pg_temp.reject_coupon('coupons.quote',admin,args||'{"code":"MINIMUM"}','minimum gift price');
  perform public.fl_coupon('admin.coupons.create',admin,offer||'{"code":"CATEGORY","categories":["care"]}');
  perform pg_temp.reject_coupon('coupons.quote',admin,args||'{"code":"CATEGORY"}','category mismatch');
  perform pg_temp.assert_coupon(public.fl_coupon('coupons.quote',admin,args||'{"code":"CATEGORY","product_id":"xxx1"}')
    #>>'{coupon,amount_minor}'='8900','matching category');
  update foreverlink_private.products set price_minor=6900 where id='xxx1';
  perform pg_temp.assert_coupon(pg_temp.listed_coupon(public.fl_coupon('admin.coupons.list',admin,binding),
    'MINIMUM')->>'has_eligible_gift'='false','catalogue changes no longer satisfy minimum');
end $$;

select 'Coupon rollback checks passed' as result;
rollback;
