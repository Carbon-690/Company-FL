-- Paid guest checkout uses one random capability per order. Only its hash enters
-- the database. Account identity, recipient gift tokens and provider receipts
-- remain separate authorities; free allowance still requires a verified account.
create function foreverlink_private.guest_order_access(o foreverlink_private.orders, guest_hash text) returns boolean
language sql immutable set search_path='' as $$
 select coalesce(o.source='standard' and o.kind='paid' and o.purchaser_id is null and o.current_owner_id is null
  and guest_hash ~ '^[a-f0-9]{64}$' and o.guest_hash=guest_hash,false);
$$;
revoke all on function foreverlink_private.guest_order_access(foreverlink_private.orders,text) from public,anon,authenticated,service_role;

-- Extend the existing guarded implementations, retaining mode/account/amount
-- checks, provider setup leases, release gates, upload ownership and cleanup.
do $patch$
declare d text; old text;
begin
 d:=pg_get_functiondef('public.fl_production_before_gift_delivery(text,uuid,jsonb)'::regprocedure);
 old:='if not actor_verified then raise exception using errcode=''P0001'',message=''Sign in and claim this draft before submitting personalization.''; end if;';
 if (length(d)-length(replace(d,old,'')))/length(old)<>1 then raise exception 'Unexpected personalization submission guard.'; end if;
 d:=replace(d,old,'if not actor_verified and not foreverlink_private.guest_order_access(o,p_payload->>''_guest_hash'') then raise exception using errcode=''P0001'',message=''A verified account or saved paid order session is required.''; end if;');
 old:='(o.current_owner_id is null and o.guest_hash is not null and o.guest_hash=p_payload->>''_guest_hash'')';
 if (length(d)-length(replace(d,old,'')))/length(old)<>2 then raise exception 'Unexpected private content capability guards.'; end if;
 d:=replace(d,old,'foreverlink_private.guest_order_access(o,p_payload->>''_guest_hash'')');
 execute d;

 d:=pg_get_functiondef('public.fl_payment(text,uuid,jsonb)'::regprocedure);
 old:='if not found or p_actor is null or o.purchaser_id is distinct from p_actor or not exists(select 1 from auth.users where id=p_actor and email is not null and email_confirmed_at is not null and not coalesce(is_anonymous,false)) then';
 if (length(d)-length(replace(d,old,'')))/length(old)<>1 then raise exception 'Unexpected payment purchaser guard.'; end if;
 d:=replace(d,old,'if not found or not ((p_actor is not null and coalesce(o.purchaser_id=p_actor,false) and exists(select 1 from auth.users where id=p_actor and email is not null and email_confirmed_at is not null and not coalesce(is_anonymous,false))) or foreverlink_private.guest_order_access(o,p_payload->>''_guest_hash'')) then');
 old:='if o.id is null or p_actor is null or o.purchaser_id is distinct from p_actor then';
 if (length(d)-length(replace(d,old,'')))/length(old)<>1 then raise exception 'Unexpected payment setup guard.'; end if;
 d:=replace(d,old,'if o.id is null or not (coalesce(o.purchaser_id=p_actor,false) or foreverlink_private.guest_order_access(o,p_payload->>''_guest_hash'')) then');
 old:='''payment:''||p_actor::text';
 if (length(d)-length(replace(d,old,'')))/length(old)<>1 then raise exception 'Unexpected payment rate limit.'; end if;
 d:=replace(d,old,'''payment:''||coalesce(p_actor::text,''guest:''||(p_payload->>''_guest_hash''))');
 old:='values(o.id,p_actor,''purchase''';
 if (length(d)-length(replace(d,old,'')))/length(old)<>1 then raise exception 'Unexpected payment payer binding.'; end if;
 d:=replace(d,old,'values(o.id,o.purchaser_id,''purchase''');
 -- Account payment notifications require a verified purchaser email. Guests
 -- obtain their receipt from checkout.resume and receive the gift through their
 -- selected contacts; never enqueue an account email with a null destination.
 old:='insert into foreverlink_private.jobs(kind,order_id,dedupe_key,payload,status,available_at)';
 if (length(d)-length(replace(d,old,'')))/length(old)<>1 then raise exception 'Unexpected purchaser receipt enqueue.'; end if;
 d:=replace(d,old,'if o.purchaser_id is not null then '||old);
 old:='on conflict(dedupe_key) do nothing;';
 if (length(d)-length(replace(d,old,'')))/length(old)<>1 then raise exception 'Unexpected purchaser receipt dedupe.'; end if;
 d:=replace(d,old,old||' end if;');
 execute d;

 d:=pg_get_functiondef('public.fl_gift(text,uuid,jsonb)'::regprocedure);
 old:='elsif p_actor is null or not exists(select 1 from auth.users u where u.id=p_actor and u.email_confirmed_at is not null and u.email is not null and not coalesce(u.is_anonymous,false)) then';
 if (length(d)-length(replace(d,old,'')))/length(old)<>1 then raise exception 'Unexpected gift owner account guard.'; end if;
 d:=replace(d,old,'elsif not ((p_actor is not null and exists(select 1 from auth.users u where u.id=p_actor and u.email_confirmed_at is not null and u.email is not null and not coalesce(u.is_anonymous,false))) or (p_action in (''gifts.prepare'',''gifts.link'') and exists(select 1 from foreverlink_private.orders go where go.id=(p_payload->>''order_id'')::uuid and foreverlink_private.guest_order_access(go,p_payload->>''_guest_hash'')))) then');
 old:='(p_action<>''gifts.prepare_internal'' and o.current_owner_id is distinct from p_actor)';
 if (length(d)-length(replace(d,old,'')))/length(old)<>1 then raise exception 'Unexpected gift owner guard.'; end if;
 d:=replace(d,old,'(p_action<>''gifts.prepare_internal'' and not (coalesce(o.current_owner_id=p_actor,false) or (p_action<>''gifts.preview'' and foreverlink_private.guest_order_access(o,p_payload->>''_guest_hash''))))');
 execute d;

 d:=pg_get_functiondef('public.fl_production_before_delivery_controls(text,uuid,jsonb)'::regprocedure);
 old:='if p_actor is null or not exists(select 1 from auth.users where id=p_actor and email is not null and email_confirmed_at is not null and not coalesce(is_anonymous,false)) then';
 if (length(d)-length(replace(d,old,'')))/length(old)<>1 then raise exception 'Unexpected delivery account guard.'; end if;
 d:=replace(d,old,'if not ((p_actor is not null and exists(select 1 from auth.users where id=p_actor and email is not null and email_confirmed_at is not null and not coalesce(is_anonymous,false))) or (p_action in (''delivery.update'',''delivery.resend'') and exists(select 1 from foreverlink_private.orders go where go.id=(p_payload->>''order_id'')::uuid and foreverlink_private.guest_order_access(go,p_payload->>''_guest_hash'')))) then');
 old:='(p_action not like ''admin.%'' and o.current_owner_id is distinct from p_actor)';
 if (length(d)-length(replace(d,old,'')))/length(old)<>1 then raise exception 'Unexpected delivery owner guard.'; end if;
 d:=replace(d,old,'(p_action not like ''admin.%'' and not (coalesce(o.current_owner_id=p_actor,false) or foreverlink_private.guest_order_access(o,p_payload->>''_guest_hash'')))');
 execute d;

 d:=pg_get_functiondef('public.fl_production(text,uuid,jsonb)'::regprocedure);
 old:='o2.current_owner_id=p_actor';
 if (length(d)-length(replace(d,old,'')))/length(old)<>1 then raise exception 'Unexpected manual WhatsApp resend guard.'; end if;
 d:=replace(d,old,'(coalesce(o2.current_owner_id=p_actor,false) or foreverlink_private.guest_order_access(o2,p_payload->>''_guest_hash''))');
 execute d;

 -- checkout_access is set only after order authorization. It already controls
 -- buyer prices; include delivery facts through the same safe projection.
 d:=pg_get_functiondef('foreverlink_private.order_projection_before_manual_whatsapp(foreverlink_private.orders,uuid,boolean,boolean)'::regprocedure);
 old:='case when is_admin or p.current_owner_id=actor then';
 if (length(d)-length(replace(d,old,'')))/length(old)<>1 then raise exception 'Unexpected delivery projection.'; end if;
 d:=replace(d,old,'case when is_admin or (checkout_access and p.current_owner_id is null and p.guest_hash is not null) or p.current_owner_id=actor then');
 execute d;
 d:=pg_get_functiondef('foreverlink_private.order_projection(foreverlink_private.orders,uuid,boolean,boolean)'::regprocedure);
 old:='if not (is_admin or p.current_owner_id=actor)';
 if (length(d)-length(replace(d,old,'')))/length(old)<>1 then raise exception 'Unexpected manual delivery projection.'; end if;
 d:=replace(d,old,'if not (is_admin or (checkout_access and p.current_owner_id is null and p.guest_hash is not null) or p.current_owner_id=actor)');
 execute d;
end $patch$;

create function foreverlink_private.checkout_projection(o foreverlink_private.orders,actor uuid) returns jsonb
language sql stable set search_path='' as $$
 select foreverlink_private.order_projection(o,actor,false,true)||jsonb_build_object('template_key',o.template_key,'artifact_available',foreverlink_private.gift_viewable(o))
 ||case when o.current_owner_id is null and o.purchaser_id is null and o.guest_hash is not null then jsonb_build_object('role','guest') else '{}'::jsonb end;
$$;
revoke all on function foreverlink_private.checkout_projection(foreverlink_private.orders,uuid) from public,anon,authenticated,service_role;

alter function public.fl_production(text,uuid,jsonb) rename to fl_production_before_guest_journey;
revoke all on function public.fl_production_before_guest_journey(text,uuid,jsonb) from public,anon,authenticated,service_role;
create function public.fl_production(p_action text,p_actor uuid default null,p_payload jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
declare o foreverlink_private.orders%rowtype; result jsonb; content jsonb; actor_verified boolean;
begin
 if p_action is null or jsonb_typeof(p_payload) is distinct from 'object' then raise exception using errcode='P0001',message='Invalid checkout request.'; end if;
 select p_actor is not null and exists(select 1 from auth.users u where u.id=p_actor and u.email is not null and u.email_confirmed_at is not null and not coalesce(u.is_anonymous,false)) into actor_verified;
 if p_actor is not null and not actor_verified then raise exception using errcode='P0001',message='A verified account is required.'; end if;
 if p_action='orders.draft' and p_actor is null then
  if coalesce(p_payload->>'_guest_hash','') !~ '^[a-f0-9]{64}$' then raise exception using errcode='P0001',message='A saved guest order session is required.'; end if;
  -- Retry of a committed draft never consumes another creation allowance.
  if not exists(select 1 from foreverlink_private.orders where request_subject='guest:'||(p_payload->>'_guest_hash') and request_key=p_payload->>'request_key') then
   if not foreverlink_private.consume_gift_attempt('guest-create:global',1000)
    or not foreverlink_private.consume_gift_attempt('guest-create:client:'||coalesce(p_payload->>'_client_hash','unavailable'),20)
    or not foreverlink_private.consume_gift_attempt('guest-create:session:'||(p_payload->>'_guest_hash'),5) then raise exception using errcode='P0001',message='Too many gift drafts. Please wait before creating another.'; end if;
  end if;
 end if;
 if p_action in ('checkout.resume','checkout.status','checkout.claim','checkout.delivery') then
  select * into o from foreverlink_private.orders where id=(p_payload->>'order_id')::uuid for update;
  if not found or not ((p_action='checkout.status' and coalesce(o.purchaser_id=p_actor,false))
   or (p_action<>'checkout.status' and coalesce(o.current_owner_id=p_actor,false) and coalesce(o.purchaser_id=p_actor,false))
   or foreverlink_private.guest_order_access(o,p_payload->>'_guest_hash')) then raise exception using errcode='P0001',message='Order not found or access denied.'; end if;
  if p_action='checkout.delivery' then
   if o.paid_at is not null or o.released_at is not null or o.fulfilment_status<>'draft' or exists(select 1 from foreverlink_private.personalizations where order_id=o.id and locked_at is not null) then raise exception using errcode='P0001',message='Delivery is finalised for this checkout.'; end if;
   result:=public.fl_production_before_guest_journey('delivery.update',p_actor,p_payload);
   select * into o from foreverlink_private.orders where id=o.id;
   return result||jsonb_build_object('order',foreverlink_private.checkout_projection(o,p_actor));
  end if;
  if p_action='checkout.claim' then
   if not actor_verified then raise exception using errcode='P0001',message='Sign in to save this order to your account.'; end if;
   if o.purchaser_id=p_actor and o.current_owner_id=p_actor then return jsonb_build_object('claimed',true,'order',foreverlink_private.checkout_projection(o,p_actor)); end if;
   if not foreverlink_private.guest_order_access(o,p_payload->>'_guest_hash') then raise exception using errcode='P0001',message='Guest order not found or claim access denied.'; end if;
   update foreverlink_private.orders set purchaser_id=p_actor,current_owner_id=case when content_cleanup_started_at is null and content_deleted_at is null then p_actor end,guest_hash=null where id=o.id returning * into o;
   -- Keep the provider ledger bound to the same purchaser after account claim.
   update foreverlink_private.payments set payer_id=p_actor where order_id=o.id and payer_id is null;
   insert into foreverlink_private.order_ownership_events(order_id,new_owner_id,actor_id,reason) values(o.id,o.current_owner_id,p_actor,'guest_claim');
   return jsonb_build_object('claimed',true,'order',foreverlink_private.checkout_projection(o,p_actor));
  end if;
  result:=jsonb_build_object('order',foreverlink_private.checkout_projection(o,p_actor));
  if p_action='checkout.status' then return result; end if;
  if o.content_deleted_at is not null or o.content_cleanup_started_at is not null then
   return result||jsonb_build_object('personalization',null,'uploads','[]'::jsonb,'payment',(select foreverlink_private.payment_projection(p) from foreverlink_private.payments p where p.order_id=o.id and p.purpose='purchase'));
  end if;
  content:=public.fl_production_before_guest_journey('personalizations.get',p_actor,p_payload);
  return result||content||jsonb_build_object('payment',(select foreverlink_private.payment_projection(p) from foreverlink_private.payments p where p.order_id=o.id and p.purpose='purchase'));
 end if;
 result:=public.fl_production_before_guest_journey(p_action,p_actor,p_payload);
 if p_action='catalog.list' then return result||jsonb_build_object('capabilities',coalesce(result->'capabilities','{}'::jsonb)||jsonb_build_object('guest_checkout_enabled',true)); end if;
 return result;
end $$;
revoke all on function public.fl_production(text,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.fl_production(text,uuid,jsonb) to service_role;
