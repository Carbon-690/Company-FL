-- Synthetic captures and a calendar boundary. No provider calls or committed data.
begin;
do $$
declare
  oid uuid;
  payment uuid;
  moment timestamptz;
  day_ist date;
  expected integer;
  buyer uuid:=gen_random_uuid();
  rejected boolean:=false;
begin
  insert into auth.users(id,instance_id,aud,role,email,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,is_anonymous,created_at,updated_at)
    values(buyer,'00000000-0000-0000-0000-000000000000','authenticated','authenticated','daily-fixture@example.invalid',now(),'{}','{}',false,now(),now());
  begin
    perform public.fl_production('orders.draft',buyer,'{"product_id":"xxx3","request_key":"whatsapp-free-rejection","delivery":{"whatsapp":"+919876543210"}}');
  exception when sqlstate 'P0001' then rejected:=sqlerrm like 'Free gifts use email%';
  end;
  if not rejected then raise exception 'Free WhatsApp draft was not rejected'; end if;
  if has_function_privilege('service_role','public.fl_production_before_whatsapp_queue(text,uuid,jsonb)','EXECUTE')
    or has_table_privilege('authenticated','foreverlink_private.paid_order_numbers','SELECT') then raise exception 'Unexpected browser or service access'; end if;

  for i in 1..6 loop
    moment:='2040-02-14 18:29:56+00'::timestamptz + i*interval '1 second';
    day_ist:=(moment at time zone 'Asia/Kolkata')::date;
    expected:=case when i<4 then i else i-3 end;
    insert into foreverlink_private.orders(product_id,product_title,template_key,template_version,kind,
      purchaser_id,current_owner_id,request_subject,request_key,amount_minor,currency,status,hosting_months,
      original_delivery,operational_delivery)
    values('xxx2','Number fixture','melody-secret',2,'paid',buyer,buyer,'daily-fixture','daily-order-'||i,4200,'INR','PAYMENT_PENDING',6,
      '{}',case when i=3 then '{"whatsapp":"+919876543210"}'::jsonb else '{"email":"buyer@example.invalid"}'::jsonb end)
    returning id into oid;
    insert into foreverlink_private.payments(order_id,payer_id,purpose,amount_minor,currency,status,provider_mode,provider_payment_id)
      values(oid,buyer,'purchase',4200,'INR','authorized','live','daily-order-'||oid) returning id into payment;
    if exists(select 1 from foreverlink_private.paid_order_numbers where order_id=oid) then raise exception 'Authorization counted'; end if;
    update foreverlink_private.payments set status='captured',paid_at=moment where id=payment;
    update foreverlink_private.payments set status='captured',paid_at=moment where id=payment;
    insert into foreverlink_private.payments(order_id,payer_id,purpose,amount_minor,currency,status,provider_mode,paid_at)
      values(oid,buyer,'extension',100,'INR','captured','live',moment);
    if not exists(select 1 from foreverlink_private.paid_order_numbers where order_id=oid and order_day=day_ist and day_number=expected)
      or (select total from foreverlink_private.paid_order_days where order_day=day_ist) is distinct from expected
    then raise exception 'Incorrect daily capture number %',i; end if;
  end loop;
end $$;
rollback;
