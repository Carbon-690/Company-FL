-- Synthetic payment attempts only. No provider requests or committed changes.
begin;

insert into auth.users(id,instance_id,aud,role,email,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,is_anonymous)
values ('fa990000-0000-4000-8000-000000000001','00000000-0000-0000-0000-000000000000','authenticated','authenticated','retry@example.invalid',now(),'{}','{}',false);
insert into foreverlink_private.admin_users(user_id) values ('fa990000-0000-4000-8000-000000000001');

do $$
declare
  buyer constant uuid:='fa990000-0000-4000-8000-000000000001';
  binding constant jsonb:='{"_mode":"live","_key_id":"rzp_live_retry","_account_id":"acc_retry"}';
  oid uuid; args jsonb; r jsonb; snapshot jsonb; ev jsonb; total int; code text;
begin
  foreach total in array array[0,3450,690] loop
    code:='SWITCH'||total;
    perform public.fl_coupon('admin.coupons.create',buyer,jsonb_build_object(
      'code',code,'discount_bps',10000-total*10000/6900,'redemption_limit',1));
    oid:=(public.fl_production('orders.draft',buyer,jsonb_build_object(
      'product_id','xxx2','request_key','coupon-retry-'||total,'delivery',jsonb_build_object('email','retry@example.invalid')))#>>'{order,id}')::uuid;
    perform public.fl_production('personalizations.update',buyer,jsonb_build_object('order_id',oid,'schema_version',2,
      'data','{"recipient":"Synthetic","message":"Retry fixture","music":[]}'::jsonb));
    perform public.fl_production('personalizations.lock',buyer,jsonb_build_object('order_id',oid));
    args:=binding||jsonb_build_object('order_id',oid,'code',code,'original_amount_minor',6900,'amount_minor',total);
    r:=public.fl_payment('payment.begin',buyer,binding||jsonb_build_object('order_id',oid));
    begin
      perform public.fl_coupon('coupons.start',buyer,args);
      raise exception using errcode='P0002',message='Creating payment was replaced';
    exception when sqlstate 'P0001' then null; end;
    perform public.fl_payment('payment.attach',buyer,binding||jsonb_build_object(
      'payment_id',r#>>'{payment,id}','claim_token',r->>'claim_token','provider_order_id','order_before'||total));
    ev:=binding||jsonb_build_object('provider_order_id','order_before'||total,'provider_payment_id','pay_before'||total,
      'amount_minor',6900,'currency','INR','provider_event_id','webhook:earlier'||total,'status','captured');
    if total=3450 then
      perform public.fl_payment('payment.event',null,ev||'{"status":"failed","provider_event_id":"webhook:earlierfailed"}');
    end if;
    r:=public.fl_coupon('coupons.quote',buyer,args);
    if (r#>>'{coupon,amount_minor}')::int is distinct from total then raise exception 'Wrong quote'; end if;
    snapshot:=public.fl_coupon('coupons.start',buyer,args)->'check_payment';
    if snapshot is null or exists(select 1 from foreverlink_private.coupon_attempts where order_id=oid)
      or not exists(select 1 from foreverlink_private.payments where order_id=oid and purpose='purchase')
      then raise exception 'Checking payment must not reserve a coupon or retire payment'; end if;
    begin
      perform public.fl_coupon('coupons.start',buyer,args||jsonb_build_object('_checked_payment',snapshot-'id'));
      raise exception using errcode='P0002',message='Stale snapshot accepted';
    exception when sqlstate 'P0001' then null; end;
    args:=args||jsonb_build_object('_checked_payment',snapshot);
    if total=3450 then
      perform public.fl_payment('payment.begin',buyer,binding||jsonb_build_object('order_id',oid));
      begin
        perform public.fl_coupon('coupons.start',buyer,args);
        raise exception using errcode='P0002',message='Concurrent full-price retry did not invalidate the switch';
      exception when sqlstate 'P0001' then null; end;
      args:=args-'_checked_payment';
      snapshot:=public.fl_coupon('coupons.start',buyer,args)->'check_payment';
      args:=args||jsonb_build_object('_checked_payment',snapshot);
    end if;
    if total=690 then
      -- A webhook wins the order lock before the service can switch.
      perform public.fl_payment('payment.event',null,ev||'{"status":"authorized","provider_event_id":"webhook:earlierAuth"}');
      begin
        perform public.fl_coupon('coupons.start',buyer,args);
        raise exception using errcode='P0002',message='Authorization did not stop checkout';
      exception when sqlstate 'P0001' then null; end;
      perform public.fl_payment('payment.event',null,ev);
      begin
        perform public.fl_coupon('coupons.start',buyer,args);
        raise exception using errcode='P0002',message='Capture did not stop checkout';
      exception when sqlstate 'P0001' then null; end;
      continue;
    end if;
    r:=public.fl_coupon('coupons.start',buyer,args);
    if not exists(select 1 from foreverlink_private.payments where order_id=oid and purpose='superseded_purchase')
      or exists(select 1 from foreverlink_private.payments where order_id=oid and purpose='purchase')
      then raise exception 'Wrong active payment after switch'; end if;
    if public.fl_coupon('coupons.start',buyer,args)#>>'{attempt,id}' is distinct from r#>>'{attempt,id}' then
      raise exception 'Retry created another checkout'; end if;
    if total=0 then
      if r->>'state' is distinct from 'confirmed' then raise exception 'Zero-charge confirmation failed'; end if;
    else
      perform public.fl_coupon('coupons.attach',null,binding||jsonb_build_object('attempt_id',r#>>'{attempt,id}',
        'claim_token',r->>'claim_token','provider_link_id','plink_retry','checkout_url','https://rzp.io/i/retry'));
      perform public.fl_payment('payment.event',null,ev||'{"status":"authorized","provider_event_id":"webhook:lateAuth"}');
      if public.fl_coupon('coupons.status',buyer,binding||jsonb_build_object('order_id',oid))->>'state' is distinct from 'needs_attention'
        then raise exception 'Late authorization left the discounted link open'; end if;
      perform public.fl_coupon('coupons.reconcile',null,binding||jsonb_build_object('attempt_id',r#>>'{attempt,id}',
        'provider_link_id','plink_retry','provider_status','captured','provider_payment_id','pay_discount','provider_order_id','order_discount',
        'provider_amount_minor',total,'provider_currency','INR','event_id','coupon:retry'));
    end if;
    if public.fl_payment('payment.lookup',null,ev)#>>'{payment,purpose}' is distinct from 'superseded_purchase'
      then raise exception 'Late payment cannot be reconciled'; end if;
    perform public.fl_payment('payment.event',null,ev);
    perform public.fl_payment('payment.event',null,ev);
    if (select count(*) from foreverlink_private.provider_events where provider_event_id=ev->>'provider_event_id')<>1
      or not exists(select 1 from foreverlink_private.orders o where o.id=oid and foreverlink_private.has_gift_settlement(o)
        and (o.paid_at is null)=(total=0))
      or (select count(*) from foreverlink_private.payments where order_id=oid and status='captured')<>(total>0)::int
      or exists(select 1 from foreverlink_private.payments where order_id=oid and status='captured' and amount_minor<>total)
      or (select count(*) from foreverlink_private.jobs where order_id=oid and kind='notification.payment_confirmed')<>(total>0)::int
      then raise exception 'Late evidence changed settlement or receipt'; end if;
    if not ((public.fl_coupon('admin.coupons.list',buyer,binding)->'attention') @>
        jsonb_build_array(jsonb_build_object('provider_payment_id',ev->>'provider_payment_id','kind','late_capture')))
      then raise exception 'Missing admin reconciliation'; end if;
  end loop;
end $$;

rollback;
