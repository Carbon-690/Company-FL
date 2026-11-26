-- Public checkout previews use a service-only RPC. Only the abuse counters
-- are written here. Verified quotes and settlement stay in fl_coupon.
create function public.fl_coupon_preview(p_action text, p_actor uuid, p_payload jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 product foreverlink_private.products%rowtype;
 coupon foreverlink_private.coupons%rowtype;
 requested_code text:=p_payload->>'code';
 mode text:=p_payload->>'_mode';
 client_hash text:=p_payload->>'_client_hash';
 total bigint;
begin
 if p_action is distinct from 'coupons.preview' or p_actor is not null or jsonb_typeof(p_payload) is distinct from 'object'
   or coalesce(requested_code,'') !~ '^[A-Z0-9][A-Z0-9_-]{0,39}$'
   or coalesce(length(p_payload->>'product_id'),0) not between 1 and 80
   or coalesce(mode,'') not in ('live','test')
   or coalesce(client_hash,'') !~ '^[a-f0-9]{64}$' then
   return '{"state":"unavailable"}'::jsonb;
 end if;

 -- Return denials so failed lookups also commit their abuse counters.
 if not foreverlink_private.consume_gift_attempt('coupon-preview:client:'||client_hash,20) then
   return '{"state":"rate_limited"}'::jsonb;
 end if;
 if not foreverlink_private.consume_gift_attempt('coupon-preview:global',1000) then
   return '{"state":"rate_limited"}'::jsonb;
 end if;

 select * into product from foreverlink_private.products where id=p_payload->>'product_id';
 if not coalesce(foreverlink_private.coupon_product(product),false) then
   return '{"state":"unavailable"}'::jsonb;
 end if;
 select * into coupon from foreverlink_private.coupons c where c.code=requested_code;
 if coupon.id is null or not coupon.active or (coupon.product_id is not null and coupon.product_id<>product.id) then
   return '{"state":"unavailable"}'::jsonb;
 end if;

 -- Match the public admission and rounding rules of fl_coupon. Per-account
 -- and saved-order eligibility are checked only during verified checkout.
 if (select count(*) from foreverlink_private.coupon_attempts a where a.coupon_id=coupon.id
     and a.provider_mode=mode and a.status in ('reserved','redeemed'))>=coupon.redemption_limit then
   return '{"state":"depleted"}'::jsonb;
 end if;
 total:=product.price_minor-(product.price_minor*coupon.discount_bps/10000);
 if total between 1 and 99 or (total=0 and mode<>'live') then
   return '{"state":"unavailable"}'::jsonb;
 end if;
 return jsonb_build_object('state','preview','coupon',foreverlink_private.coupon_breakdown(coupon,product.price_minor,total));
end;
$$;

revoke all on function public.fl_coupon_preview(text,uuid,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.fl_coupon_preview(text,uuid,jsonb) to service_role;
