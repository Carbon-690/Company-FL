-- One active purchase per order. Preserve the old merchant binding and all
-- events so even an already-open Razorpay tab can be reconciled later.
alter table foreverlink_private.payments
  drop constraint payments_purpose_check,
  add constraint payments_purpose_check check (purpose in
    ('purchase','custom_initial','custom_extra','extension','superseded_purchase')),
  add column superseded_by_coupon uuid references foreverlink_private.coupons(id),
  add column superseded_attention_at timestamptz,
  add constraint fl_superseded_unpaid check (
    (purpose='superseded_purchase')=(superseded_by_coupon is not null)
    and (purpose<>'superseded_purchase' or (status in ('created','failed') and paid_at is null))
    and (superseded_attention_at is null or purpose='superseded_purchase'));
create index fl_superseded_coupon on foreverlink_private.payments(superseded_by_coupon);

-- Patch only the admission and evidence branches. Preserve existing coupon
-- policy, settlement, rate limits, and provider signatures. Fail on drift.
do $migration$
declare d text; patch record;
begin
  d:=pg_get_functiondef('public.fl_coupon(text,uuid,jsonb)'::regprocedure);
  for patch in select * from (values
    ($old$or exists(select 1 from foreverlink_private.payments where order_id=o.id and purpose='purchase')$old$,
     $new$or exists(select 1 from foreverlink_private.payments where order_id=o.id and superseded_attention_at is not null)$new$),
    ($old$if p_action='coupons.quote' then return jsonb_build_object$old$,
     $new$if o.id is not null then
     select * into pay from foreverlink_private.payments where order_id=o.id and purpose='purchase';
     if pay.id is not null and (
       pay.status not in ('created','failed') or pay.paid_at is not null
       or not ((pay.setup_state='ready' and pay.provider_order_id is not null)
               or (pay.setup_state='failed' and pay.provider_order_id is null))
       or pay.provider_mode is distinct from v_mode or o.payment_mode is distinct from v_mode
       or pay.provider_account_id is distinct from v_account or pay.provider_key_id is distinct from v_key
       or pay.payer_id is distinct from p_actor or pay.amount_minor is distinct from o.amount_minor
       or pay.currency is distinct from o.currency) then
       raise exception using errcode='P0001',message='Check the existing payment before applying a coupon.';
     end if;
   end if;
   if p_action='coupons.quote' then return jsonb_build_object$new$),
    ($old$if v_total=0 then$old$,
     $new$-- The service checks Razorpay outside this transaction and calls
   -- start again with the exact snapshot. Both calls lock the order first.
   if pay.id is not null then
     if not (p_payload?'_checked_payment') then
       return jsonb_build_object('check_payment',foreverlink_private.payment_projection(pay));
     end if;
     if p_payload->'_checked_payment' is distinct from foreverlink_private.payment_projection(pay) then
       raise exception using errcode='P0001',message='Payment changed. Check its status before continuing.';
     end if;
     update foreverlink_private.payments set purpose='superseded_purchase',
       superseded_by_coupon=c.id,setup_claim=null,setup_lease_until=null,updated_at=v_now where id=pay.id;
   elsif p_payload?'_checked_payment' then
     raise exception using errcode='P0001',message='Payment changed. Check its status before continuing.';
   end if;
   if v_total=0 then$new$),
    ($old$order by detected_at desc limit 100$old$,
     $new$union all
         select prior.id,c.code,o.reference,null,prior.provider_payment_id,
           prior.superseded_attention_at,case when exists(
             select 1 from foreverlink_private.provider_events e where e.payment_id=prior.id
               and e.event_type='razorpay.captured') then 'late_capture' else 'mismatch' end
         from foreverlink_private.payments prior
         join foreverlink_private.coupons c on c.id=prior.superseded_by_coupon
         join foreverlink_private.orders o on o.id=prior.order_id
         where prior.superseded_attention_at is not null and prior.provider_mode=coalesce(v_mode,'live')
         order by detected_at desc limit 100$new$)
  ) as changes(original,replacement) loop
    if length(d)-length(replace(d,patch.original,''))<>length(patch.original) then
      raise exception 'Unexpected coupon admission definition: %',patch.original;
    end if;
    d:=replace(d,patch.original,patch.replacement);
  end loop;
  execute d;

  -- Never hand out a second payment link once late money needs review.
  -- Keep the attempt available for reconciliation by the provider worker.
  d:=pg_get_functiondef('foreverlink_private.coupon_checkout_state(foreverlink_private.coupon_attempts)'::regprocedure);
  if strpos(d,'when a.attention_at is not null')=0 then raise exception 'Unexpected coupon projection'; end if;
  execute replace(d,'when a.attention_at is not null',
    $new$when exists(select 1 from foreverlink_private.payments old_pay
        where old_pay.order_id=a.order_id and old_pay.superseded_attention_at is not null)
      or a.attention_at is not null$new$);

  -- Receive late evidence with normal binding, validation and deduplication.
  -- Stop before any capture trigger, entitlement, receipt or delivery work.
  d:=pg_get_functiondef('public.fl_payment_before_coupons(text,uuid,jsonb)'::regprocedure);
  for patch in select * from (values
    -- A full-price retry during the provider check invalidates its snapshot.
    ($old$if p.provider_order_id is not null then return jsonb_build_object('payment',foreverlink_private.payment_projection(p)); end if;$old$,
     $new$if p.provider_order_id is not null then
     update foreverlink_private.payments set updated_at=clock_timestamp() where id=p.id returning * into p;
     return jsonb_build_object('payment',foreverlink_private.payment_projection(p));
   end if;$new$),
    ($old$p.purpose<>'purchase'$old$,$new$p.purpose not in ('purchase','superseded_purchase')$new$),
    ($old$if v_status='failed' and p.status='authorized'$old$,
     $new$if p.purpose='superseded_purchase' then
   if v_status in ('authorized','captured') then
     update foreverlink_private.payments set superseded_attention_at=coalesce(superseded_attention_at,v_now),
       provider_payment_id=case when v_status='captured' or superseded_attention_at is null then payment_ref else provider_payment_id end,
       updated_at=v_now where id=p.id returning * into p;
   end if;
   return jsonb_build_object('payment',foreverlink_private.payment_projection(p));
  end if;
  if v_status='failed' and p.status='authorized'$new$)
  ) as changes(original,replacement) loop
    if length(d)-length(replace(d,patch.original,''))<>length(patch.original) then
      raise exception 'Unexpected payment event definition: %',patch.original;
    end if;
    d:=replace(d,patch.original,patch.replacement);
  end loop;
  execute d;

  d:=pg_get_functiondef('public.fl_payment(text,uuid,jsonb)'::regprocedure);
  if strpos(d,'if p_actor=o.purchaser_id and exists')=0 then raise exception 'Unexpected payment admission'; end if;
  execute replace(d,'if p_actor=o.purchaser_id and exists',
    $new$if p_action='payment.begin' and exists(select 1 from foreverlink_private.payments
       where order_id=o.id and superseded_attention_at is not null) then
     raise exception using errcode='P0001',message='An earlier payment needs review. Contact support before paying again.';
   end if;
   if p_actor=o.purchaser_id and exists$new$);
end $migration$;
