-- Follow-up only if the original production lifecycle migration was already applied.
create or replace function public.fl_production(p_action text,p_actor uuid default null,p_payload jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
#variable_conflict use_column
declare
 o foreverlink_private.orders%rowtype; p foreverlink_private.products%rowtype; t foreverlink_private.custom_tickets%rowtype;
 f foreverlink_private.uploads%rowtype; j foreverlink_private.jobs%rowtype; tr foreverlink_private.order_transfer_codes%rowtype;
 pers foreverlink_private.personalizations%rowtype; s foreverlink_private.settings%rowtype;
 result jsonb; v jsonb; delivery jsonb; actor_verified boolean:=false; admin boolean:=false;
 v_now timestamptz:=clock_timestamp(); subject text; key text; action text:=p_action;
 v_id uuid; v_attempt uuid; v_channel text; v_destination text; v_code text; v_limit integer; v_count integer; v_date date; v_size bigint; v_type text; success boolean;
begin
 if p_payload is null or jsonb_typeof(p_payload)<>'object' or p_action is null then raise exception using errcode='P0001',message='Invalid request.'; end if;
 if p_actor is not null then
   select exists(select 1 from auth.users u where u.id=p_actor and u.email_confirmed_at is not null and u.email is not null and not coalesce(u.is_anonymous,false)) into actor_verified;
   if not actor_verified then raise exception using errcode='P0001',message='A verified account is required.'; end if;
   select exists(select 1 from foreverlink_private.admin_users where user_id=p_actor and enabled) into admin;
 end if;
 if p_action like 'admin.%' and p_action<>'admin.status' and not admin then raise exception using errcode='P0001',message='Administrator access is required.'; end if;
 -- No payment provider or arbitrary external renderer bypass is exposed in this phase.
 if p_action like 'payment.%' then raise exception using errcode='P0001',message='Payment integration is unavailable.'; end if;
 if p_action in ('catalog.list','reviews.list','reviews.featured','reviews.eligible','reviews.eligibility','reviews.mine','reviews.create','reviews.delete','profile.get','profile.update','admin.catalog.update','admin.reviews.list','admin.reviews.feature','admin.members.list','admin.members.lookup','admin.members.add','admin.activity.list','admin.status') then
   return public.fl_community(p_action,p_actor,p_payload);
 end if;
 if p_action like 'jobs.%' then
   if p_actor is not null then raise exception using errcode='P0001',message='Internal worker access required.'; end if;
 elsif p_action not in ('orders.draft','checkout.status','guest.claim','gift.access','personalizations.get','personalizations.update','personalizations.lock','uploads.prepare','uploads.inspect','uploads.complete','uploads.read','uploads.delete') and not actor_verified then
   raise exception using errcode='P0001',message='Sign in to continue.';
 end if;
 select * into s from foreverlink_private.settings where singleton;

 if p_action='orders.draft' then
   if not actor_verified then
     -- Only paid guest drafts: free admission requires a verified account.
     if coalesce(p_payload->>'_guest_hash','') !~ '^[a-f0-9]{64}$' then raise exception using errcode='P0001',message='A secure guest session is required.'; end if;
     subject:='guest:'||(p_payload->>'_guest_hash');
   else subject:='user:'||p_actor::text; end if;
   key:=p_payload->>'request_key';
   if key is null or char_length(key) not between 8 and 128 then raise exception using errcode='P0001',message='A valid request key is required.'; end if;
   perform pg_advisory_xact_lock(hashtextextended(subject||':'||key,0));
   select * into o from foreverlink_private.orders where request_subject=subject and request_key=key;
   if found then
     if o.product_id is distinct from p_payload->>'product_id' then raise exception using errcode='P0001',message='Request key already used for another product.'; end if;
     select * into pers from foreverlink_private.personalizations where order_id=o.id;
     return jsonb_build_object('order',foreverlink_private.order_projection(o,p_actor,false,true),'personalization',jsonb_build_object('data',pers.data,'schema_version',pers.schema_version,'locked_at',pers.locked_at));
   end if;
   select * into p from foreverlink_private.products where id=p_payload->>'product_id' and published for share;
   if not found then raise exception using errcode='P0001',message='Product is unavailable.'; end if;
   if not actor_verified and p.price_minor=0 then raise exception using errcode='P0001',message='Sign in to prepare a free gift.'; end if;
   if actor_verified then perform foreverlink_private.consume_creation_budget(p_actor,p_action,key); end if;
   delivery:=coalesce(p_payload->'delivery','{}'::jsonb);
   if jsonb_typeof(delivery)<>'object' or (delivery-array['email','whatsapp'])<>'{}'::jsonb then raise exception using errcode='P0001',message='Invalid delivery contacts.'; end if;
   if (nullif(delivery->>'email','') is not null and (char_length(delivery->>'email')>254 or delivery->>'email' !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$')) or (nullif(delivery->>'whatsapp','') is not null and delivery->>'whatsapp' !~ '^\+[1-9][0-9]{7,14}$') then raise exception using errcode='P0001',message='Enter valid delivery contacts.'; end if;
   insert into foreverlink_private.orders(product_id,product_title,template_key,template_version,kind,purchaser_id,current_owner_id,request_subject,request_key,guest_hash,amount_minor,currency,status,hosting_months,hosting_hours,original_delivery,operational_delivery)
   values(p.id,p.title,p.template_key,p.template_version,case when p.price_minor=0 then 'free' else 'paid' end,p_actor,p_actor,subject,key,case when not actor_verified then p_payload->>'_guest_hash' end,p.price_minor,'INR',case when p.price_minor>0 then 'PAYMENT_PENDING' else 'ACCEPTED' end,case when p.price_minor>0 then p.hosting_months end,case when p.price_minor=0 then 24 end,delivery,delivery) returning * into o;
   insert into foreverlink_private.personalizations(order_id,data) values(o.id,coalesce(p_payload->'personalization','{}'::jsonb)) returning * into pers;
   perform foreverlink_private.validate_personalization(o.id,pers.data,1,false);
   return jsonb_build_object('order',foreverlink_private.order_projection(o,p_actor,false,true),'personalization',jsonb_build_object('data',pers.data,'schema_version',pers.schema_version,'locked_at',pers.locked_at));

 elsif p_action in ('personalizations.get','personalizations.update','personalizations.lock','uploads.prepare','orders.cancel','orders.pin.update') then
   select * into o from foreverlink_private.orders where id=(p_payload->>'order_id')::uuid for update;
   if not found or not (coalesce(o.current_owner_id=p_actor,false) or (o.current_owner_id is null and o.guest_hash is not null and o.guest_hash=p_payload->>'_guest_hash')) then raise exception using errcode='P0001',message='Order not found or access denied.'; end if;
   if o.content_deleted_at is not null or o.content_cleanup_started_at is not null then raise exception using errcode='P0001',message='This gift content is no longer available.'; end if;
   select * into pers from foreverlink_private.personalizations where order_id=o.id for update;
   if p_action='personalizations.get' then
     return jsonb_build_object('personalization',jsonb_build_object('order_id',o.id,'data',pers.data,'schema_version',pers.schema_version,'locked_at',pers.locked_at,'submitted_at',pers.submitted_at,'has_pin',pers.pin_hash is not null),
       'uploads',coalesce((select jsonb_agg(jsonb_build_object('id',f.id,'filename',f.filename,'content_type',f.content_type,'size_bytes',f.size_bytes,'status',f.status) order by f.created_at) from foreverlink_private.uploads f where f.order_id=o.id and f.status in ('pending','ready')),'[]'::jsonb));
   elsif p_action='orders.pin.update' then
     if o.released_at is null or (o.retention_until is not null and o.retention_until<=v_now) then raise exception using errcode='P0001',message='PIN changes require a released gift within hosting or grace.'; end if;
     update foreverlink_private.personalizations set pin_hash=p_payload->>'_pin_hash',updated_at=v_now where order_id=o.id;
     update foreverlink_private.artifacts set access_epoch=access_epoch+1 where order_id=o.id;
     return jsonb_build_object('has_pin',nullif(p_payload->>'_pin_hash','') is not null);
   elsif p_action='orders.cancel' then
     if o.fulfilment_status not in ('draft','submitted') or o.paid_at is not null or o.released_at is not null or o.source<>'standard' then raise exception using errcode='P0001',message='Contact support to cancel this order.'; end if;
     update foreverlink_private.orders set status='CANCELLED',fulfilment_status='cancelled',retention_until=v_now where id=o.id;
     update foreverlink_private.free_reservations set status='released' where order_id=o.id and status='reserved';
     insert into foreverlink_private.jobs(kind,order_id,dedupe_key,available_at) values('content.delete',o.id,'delete:'||o.id,(select greatest(v_now,coalesce(max(upload_expires_at),v_now)) from foreverlink_private.uploads where order_id=o.id and status<>'deleted')) on conflict(dedupe_key) do nothing;
     return jsonb_build_object('cancelled',true);
   end if;
   if p_action='personalizations.lock' and pers.locked_at is not null then
     return jsonb_build_object('order',foreverlink_private.order_projection(o,p_actor),'personalization',jsonb_build_object('data',pers.data,'schema_version',pers.schema_version,'locked_at',pers.locked_at,'submitted_at',pers.submitted_at),'creation_available',false,'payments_available',false);
   end if;
   if pers.locked_at is not null or o.fulfilment_status<>'draft' then raise exception using errcode='P0001',message='Personalization is locked after submission.'; end if;
   if p_action='personalizations.update' then
     perform foreverlink_private.validate_personalization(o.id,p_payload->'data',(p_payload->>'schema_version')::integer,false);
     update foreverlink_private.personalizations set data=p_payload->'data',schema_version=(p_payload->>'schema_version')::integer,pin_hash=case when p_payload ? '_pin_hash' then p_payload->>'_pin_hash' else pin_hash end,updated_at=v_now where order_id=o.id returning * into pers;
     return jsonb_build_object('personalization',jsonb_build_object('data',pers.data,'schema_version',pers.schema_version,'locked_at',pers.locked_at,'submitted_at',pers.submitted_at,'has_pin',pers.pin_hash is not null));
   elsif p_action='personalizations.lock' then
     if not actor_verified then raise exception using errcode='P0001',message='Sign in and claim this draft before submitting personalization.'; end if;
     if nullif(o.operational_delivery->>'email','') is null and nullif(o.operational_delivery->>'whatsapp','') is null then raise exception using errcode='P0001',message='Add a buyer-controlled delivery contact before submitting.'; end if;
     perform foreverlink_private.validate_personalization(o.id,pers.data,pers.schema_version,true);
     if o.kind='free' then
       -- Reserve against India request date at accepted submission. No delivery is fabricated.
       v_date:=(v_now at time zone 'Asia/Kolkata')::date;
       perform pg_advisory_xact_lock(hashtextextended('free:'||p_actor::text||':'||v_date::text,0));
       v_limit:=case when s.busy_period then 2 else 3 end;
       select count(*) into v_count from foreverlink_private.free_reservations where subject_id=p_actor and request_date=v_date and status in ('reserved','consumed');
       if v_count>=v_limit then raise exception using errcode='P0001',message='Your India request-date free allowance is reserved or used.'; end if;
       insert into foreverlink_private.free_reservations(subject_id,request_date,order_id,admitted_limit) values(p_actor,v_date,o.id,v_limit);
     end if;
     update foreverlink_private.personalizations set locked_at=v_now,submitted_at=v_now,updated_at=v_now where order_id=o.id returning * into pers;
     update foreverlink_private.orders set fulfilment_status='submitted',submitted_at=v_now where id=o.id returning * into o;
     insert into foreverlink_private.jobs(kind,order_id,dedupe_key,status) values('artifact.fulfil',o.id,'fulfilment:'||o.id,'awaiting_implementation') on conflict(dedupe_key) do nothing;
     return jsonb_build_object('order',foreverlink_private.order_projection(o,p_actor),'personalization',jsonb_build_object('data',pers.data,'schema_version',pers.schema_version,'locked_at',pers.locked_at,'submitted_at',pers.submitted_at),'creation_available',false,'payments_available',false);
   elsif p_action='uploads.prepare' then
     v_type:=p_payload->>'content_type'; v_size:=(p_payload->>'size_bytes')::bigint;
     if v_type not in ('image/jpeg','image/png','image/webp','audio/mpeg','audio/mp4','video/mp4','application/pdf') or v_size is null or v_size<1 or v_size>(case when v_type='video/mp4' then 31457280 when v_type like 'audio/%' then 20971520 else 10485760 end) or char_length(coalesce(p_payload->>'filename','')) not between 1 and 160 then raise exception using errcode='P0001',message='Unsupported file type or size.'; end if;
     if (select count(*) from foreverlink_private.uploads where order_id=o.id and status in ('pending','ready','delete_pending'))>=20 or (select coalesce(sum(size_bytes),0) from foreverlink_private.uploads where order_id=o.id and status in ('pending','ready','delete_pending'))+v_size>125829120 then raise exception using errcode='P0001',message='This order has reached its upload allowance.'; end if;
     v_id:=gen_random_uuid();
     insert into foreverlink_private.uploads(id,order_id,uploaded_by,path,filename,content_type,size_bytes) values(v_id,o.id,p_actor,'orders/'||o.id||'/'||v_id,btrim(p_payload->>'filename'),v_type,v_size) returning * into f;
     return jsonb_build_object('upload',jsonb_build_object('id',f.id,'bucket',f.bucket,'path',f.path,'filename',f.filename,'content_type',f.content_type,'size_bytes',f.size_bytes));
   end if;

 elsif p_action in ('uploads.complete','uploads.inspect','uploads.read','uploads.delete') then
   select * into f from foreverlink_private.uploads where id=(p_payload->>'upload_id')::uuid;
   if not found then raise exception using errcode='P0001',message='Upload not found or access denied.'; end if;
   select * into o from foreverlink_private.orders where id=f.order_id for update;
   if not (coalesce(o.current_owner_id=p_actor,false) or (o.current_owner_id is null and o.guest_hash is not null and o.guest_hash=p_payload->>'_guest_hash')) or o.content_deleted_at is not null or o.content_cleanup_started_at is not null then raise exception using errcode='P0001',message='Upload not found or access denied.'; end if;
   select * into f from foreverlink_private.uploads where id=f.id for update;
   select * into pers from foreverlink_private.personalizations where order_id=o.id;
   if p_action='uploads.inspect' then
     if f.status not in ('pending','ready') or pers.locked_at is not null then raise exception using errcode='P0001',message='Upload is not available for verification.'; end if;
     return jsonb_build_object('upload',jsonb_build_object('id',f.id,'bucket',f.bucket,'path',f.path,'content_type',f.content_type,'size_bytes',f.size_bytes,'status',f.status));
   elsif p_action='uploads.read' then
     if f.status<>'ready' then raise exception using errcode='P0001',message='This upload is not available.'; end if;
     return jsonb_build_object('upload',jsonb_build_object('id',f.id,'bucket',f.bucket,'path',f.path));
   end if;
   if pers.locked_at is not null then raise exception using errcode='P0001',message='Files are locked after submission.'; end if;
   if p_action='uploads.complete' then
     if f.status='ready' then return jsonb_build_object('upload',jsonb_build_object('id',f.id,'status','ready')); end if;
     if f.status<>'pending' then raise exception using errcode='P0001',message='This upload cannot be completed.'; end if;
     select (metadata->>'size')::bigint,metadata->>'mimetype' into v_size,v_type from storage.objects where bucket_id=f.bucket and name=f.path;
     if not found or v_size is distinct from f.size_bytes or v_type is distinct from f.content_type then raise exception using errcode='P0001',message='Uploaded file does not match the permitted size and type.'; end if;
     update foreverlink_private.uploads set status='ready',verified_at=v_now where id=f.id;
     return jsonb_build_object('upload',jsonb_build_object('id',f.id,'status','ready'));
   else
     if f.status in ('delete_pending','deleted') then return jsonb_build_object('deleted',true); end if;
     update foreverlink_private.uploads set status='delete_pending' where id=f.id;
     insert into foreverlink_private.jobs(kind,order_id,dedupe_key,payload,available_at) values('upload.delete',o.id,'upload-delete:'||f.id,jsonb_build_object('upload_id',f.id),greatest(v_now,f.upload_expires_at)) on conflict(dedupe_key) do nothing;
     return jsonb_build_object('deleted',true);
   end if;

 elsif p_action='custom.cancel' then
   select * into t from foreverlink_private.custom_tickets where id=(p_payload->>'ticket_id')::uuid and customer_id=p_actor for update;
   if not found then raise exception using errcode='P0001',message='Custom request not found or access denied.'; end if;
   if t.order_id is not null then select * into o from foreverlink_private.orders where id=t.order_id for update; end if;
   if t.status='CANCELLED' then return jsonb_build_object('ticket',foreverlink_private.ticket_projection(t,p_actor)); end if;
   if t.design_started_at is not null or t.released_at is not null then raise exception using errcode='P0001',message='Contact support to discuss cancellation after design starts.'; end if;
   if char_length(btrim(coalesce(p_payload->>'reason',''))) not between 1 and 2000 then raise exception using errcode='P0001',message='Enter a cancellation reason.'; end if;
   if t.status in ('REQUESTED','PAYMENT_PENDING') and (t.order_id is null or o.paid_at is null) then
     update foreverlink_private.custom_tickets set status='CANCELLED',cancellation_requested_at=v_now,cancellation_reason=btrim(p_payload->>'reason'),cancellation_resolved_at=v_now where id=t.id returning * into t;
     if t.order_id is not null then update foreverlink_private.orders set status='CANCELLED',fulfilment_status='cancelled',retention_until=v_now where id=o.id; end if;
     return jsonb_build_object('ticket',foreverlink_private.ticket_projection(t,p_actor));
   end if;
   -- Paid pre-design cancellation preserves the recorded refund entitlement.
   return public.fl_backend(p_action,p_actor,p_payload);

 elsif p_action='guest.claim' then
   if not actor_verified then raise exception using errcode='P0001',message='Sign in to claim this order.'; end if;
   select * into o from foreverlink_private.orders where id=(p_payload->>'order_id')::uuid for update;
   if not found or o.purchaser_id is not null or o.current_owner_id is not null or o.guest_hash is null or o.guest_hash is distinct from p_payload->>'_guest_hash' then raise exception using errcode='P0001',message='Guest order not found or claim access denied.'; end if;
   update foreverlink_private.orders set purchaser_id=p_actor,current_owner_id=case when content_cleanup_started_at is not null or content_deleted_at is not null then null else p_actor end,guest_hash=null where id=o.id returning * into o;
   insert into foreverlink_private.order_ownership_events(order_id,new_owner_id,actor_id,reason) values(o.id,o.current_owner_id,p_actor,case when o.current_owner_id is null then 'guest_history_claim' else 'guest_claim' end);
   return jsonb_build_object('order',foreverlink_private.order_projection(o,p_actor));

 elsif p_action in ('transfers.create','transfers.revoke','transfers.redeem') then
   if p_action='transfers.redeem' then
     -- Find without a lock, then acquire order -> code consistently with creation.
     select * into tr from foreverlink_private.order_transfer_codes where code_hash=p_payload->>'_code_hash';
     if not found then raise exception using errcode='P0001',message='Transfer code is invalid or unavailable.'; end if;
     select * into o from foreverlink_private.orders where id=tr.order_id for update;
     select * into tr from foreverlink_private.order_transfer_codes where id=tr.id for update;
     if tr.purpose<>'ownership_transfer' or tr.state<>'active' or tr.expires_at is null or tr.expires_at<=v_now or o.current_owner_id=p_actor then raise exception using errcode='P0001',message='Transfer code is invalid, expired or already used.'; end if;
   else
     select * into o from foreverlink_private.orders where id=(p_payload->>'order_id')::uuid for update;
     if not found or o.current_owner_id is distinct from p_actor then raise exception using errcode='P0001',message='Order not found or access denied.'; end if;
   end if;
   if o.kind<>'paid' or o.released_at is null or o.content_deleted_at is not null or o.content_cleanup_started_at is not null or o.retention_until is null or o.retention_until<=v_now then raise exception using errcode='P0001',message='Ownership transfer requires an available paid gift within hosting or grace.'; end if;
   if p_action='transfers.create' then
     v_code:=p_payload->>'_code_hash';
     if coalesce(v_code,'') !~ '^[a-f0-9]{64}$' then raise exception using errcode='P0001',message='A secure transfer capability is required.'; end if;
     update foreverlink_private.order_transfer_codes set state='revoked',revoked_at=v_now where order_id=o.id and state='active';
     insert into foreverlink_private.order_transfer_codes(order_id,code_hash,purpose,issued_at,expires_at) values(o.id,v_code,'ownership_transfer',v_now,v_now+interval '7 days') returning * into tr;
     return jsonb_build_object('transfer',jsonb_build_object('id',tr.id,'expires_at',tr.expires_at));
   elsif p_action='transfers.revoke' then
     update foreverlink_private.order_transfer_codes set state='revoked',revoked_at=v_now where order_id=o.id and state='active';
     return jsonb_build_object('revoked',true);
   else
     update foreverlink_private.order_transfer_codes set state='consumed',consumed_at=v_now where id=tr.id;
     insert into foreverlink_private.order_ownership_events(order_id,previous_owner_id,new_owner_id,actor_id,reason) values(o.id,o.current_owner_id,p_actor,p_actor,'transfer_capability');
     update foreverlink_private.orders set current_owner_id=p_actor where id=o.id returning * into o;
     update foreverlink_private.artifacts set access_epoch=access_epoch+1 where order_id=o.id;
     return jsonb_build_object('order',foreverlink_private.order_projection(o,p_actor));
   end if;

 elsif p_action='custom.create' then
   if p_payload->'accepted' is distinct from 'true'::jsonb or nullif(btrim(p_payload->>'terms_version'),'') is null or char_length(p_payload->>'terms_version')>100 then raise exception using errcode='P0001',message='Accept the custom terms first.'; end if;
   key:=p_payload->>'request_key';
   if char_length(coalesce(key,'')) not between 8 and 128 or char_length(coalesce(p_payload->>'brief',''))>10000 then raise exception using errcode='P0001',message='Enter a request key and brief within the supported limits.'; end if;
   perform foreverlink_private.consume_creation_budget(p_actor,p_action,key);
   insert into foreverlink_private.custom_tickets(customer_id,request_key,terms_version,brief) values(p_actor,key,btrim(p_payload->>'terms_version'),nullif(btrim(p_payload->>'brief'),'')) on conflict(customer_id,request_key) do nothing;
   select * into t from foreverlink_private.custom_tickets where customer_id=p_actor and request_key=key;
   if t.terms_version<>btrim(p_payload->>'terms_version') or t.brief is distinct from nullif(btrim(p_payload->>'brief'),'') then raise exception using errcode='P0001',message='This request key is already used for a different request.'; end if;
   return jsonb_build_object('ticket',foreverlink_private.ticket_projection(t,p_actor),'username',(select username from public.profiles where id=p_actor));

 elsif p_action in ('custom.accept_quote','custom.approve','admin.custom.quote','admin.custom.start','admin.custom.approve','admin.custom.attach','admin.custom.release','admin.custom.cancel') then
   select * into t from foreverlink_private.custom_tickets where id=(p_payload->>'ticket_id')::uuid for update;
   if not found or (p_action in ('custom.accept_quote','custom.approve') and t.customer_id is distinct from p_actor) or (p_action like 'admin.%' and not admin) then raise exception using errcode='P0001',message='Custom request not found or access denied.'; end if;
   if t.order_id is not null then select * into o from foreverlink_private.orders where id=t.order_id for update; end if;
   if p_action='admin.custom.quote' then
     if t.status not in ('REQUESTED','PAYMENT_PENDING') or t.design_started_at is not null or exists(select 1 from foreverlink_private.payments where order_id=t.order_id) then raise exception using errcode='P0001',message='This quote can no longer be changed.'; end if;
     if (p_payload->>'amount_minor')::bigint not between 1 and 1000000000 or p_payload->>'currency' is distinct from 'INR' or coalesce((p_payload->>'hosting_months')::int,6) not between 1 and 120 or char_length(btrim(coalesce(p_payload->>'scope',''))) not between 1 and 10000 or char_length(btrim(coalesce(p_payload->>'revision_terms',''))) not between 1 and 4000 then raise exception using errcode='P0001',message='Record scope, revision terms and a positive INR quote.'; end if;
     if t.order_id is null then
       insert into foreverlink_private.orders(source,product_title,template_key,kind,purchaser_id,current_owner_id,request_subject,request_key,amount_minor,currency,status,hosting_months)
       values('custom','Custom order '||t.reference,'custom','paid',t.customer_id,t.customer_id,'custom:'||t.id,'custom-quote-'||t.id,(p_payload->>'amount_minor')::bigint,'INR','PAYMENT_PENDING',coalesce((p_payload->>'hosting_months')::int,6)) returning * into o;
       insert into foreverlink_private.personalizations(order_id) values(o.id);
     else
       update foreverlink_private.orders set amount_minor=(p_payload->>'amount_minor')::bigint,hosting_months=coalesce((p_payload->>'hosting_months')::int,hosting_months) where id=o.id returning * into o;
     end if;
     update foreverlink_private.custom_tickets set scope=btrim(p_payload->>'scope'),revision_terms=btrim(p_payload->>'revision_terms'),amount_minor=o.amount_minor,currency='INR',order_id=o.id,status='PAYMENT_PENDING',quote_version=quote_version+1,quote_accepted_version=null,quote_accepted_at=null where id=t.id returning * into t;
   elsif p_action='custom.accept_quote' then
     if t.status<>'PAYMENT_PENDING' or t.quote_version<1 or (p_payload->>'quote_version')::integer is distinct from t.quote_version then raise exception using errcode='P0001',message='The quote changed; refresh and accept the current version.'; end if;
     update foreverlink_private.custom_tickets set quote_accepted_version=quote_version,quote_accepted_at=v_now where id=t.id returning * into t;
   elsif p_action='admin.custom.start' then
     if t.status<>'PAID' or t.quote_accepted_version is distinct from t.quote_version or t.cancellation_requested_at is not null or not exists(select 1 from foreverlink_private.payments where order_id=t.order_id and purpose='custom_initial' and status='captured' and amount_minor=o.amount_minor and currency=o.currency) then raise exception using errcode='P0001',message='Accepted scope and full verified payment are required before design starts.'; end if;
     update foreverlink_private.custom_tickets set status='IN_PROGRESS',design_started_at=v_now where id=t.id returning * into t;
     update foreverlink_private.orders set fulfilment_status='preparing',status='PREPARING' where id=o.id;
   elsif p_action in ('custom.approve','admin.custom.approve') then
     if t.status not in ('IN_PROGRESS','APPROVED') or t.cancellation_requested_at is not null or char_length(btrim(coalesce(p_payload->>'approval_note',''))) not between 1 and 2000 then raise exception using errcode='P0001',message='Only active design work can record final approval with a note.'; end if;
     update foreverlink_private.custom_tickets set status='APPROVED',approval_recorded_at=v_now,approval_recorded_by=p_actor,approval_note=btrim(p_payload->>'approval_note'),customer_approved_at=case when p_action='custom.approve' then v_now else customer_approved_at end,customer_approval_note=case when p_action='custom.approve' then btrim(p_payload->>'approval_note') else customer_approval_note end where id=t.id returning * into t;
   elsif p_action='admin.custom.attach' then
     raise exception using errcode='P0001',message='External artifacts cannot provide private hosting controls; integrate the private renderer first.';
   elsif p_action='admin.custom.release' then
     perform foreverlink_private.release_order(o.id,p_actor,(select renderer_version from foreverlink_private.artifacts where order_id=o.id));
     select * into t from foreverlink_private.custom_tickets where id=t.id;
   elsif p_action='admin.custom.cancel' then
     if o.paid_at is not null and t.cancellation_requested_at is null then raise exception using errcode='P0001',message='Record the paid customer cancellation before resolving it.'; end if;
     if t.released_at is not null or t.status='CANCELLED' or char_length(btrim(coalesce(p_payload->>'reason',''))) not between 1 and 2000 then raise exception using errcode='P0001',message='Cancellation requires an unreleased request and a reason.'; end if;
     update foreverlink_private.custom_tickets set status='CANCELLED',cancellation_reason=btrim(p_payload->>'reason'),cancellation_resolved_at=v_now where id=t.id returning * into t;
     if t.order_id is not null then update foreverlink_private.orders set status='CANCELLED',fulfilment_status='cancelled',retention_until=v_now where id=t.order_id; end if;
   end if;
   if admin then insert into foreverlink_private.admin_activity(actor_id,action,target_id) values(p_actor,p_action,t.id::text); end if;
   return jsonb_build_object('ticket',foreverlink_private.ticket_projection(t,p_actor,admin));

 elsif p_action='checkout.create' then
   raise exception using errcode='P0001',message='Use order preparation; payment and gift creation are unavailable.';
 elsif p_action='admin.orders.release' then
   raise exception using errcode='P0001',message='Real artifact creation and release are unavailable until the private renderer is integrated.';
 elsif p_action='gift.access' then
   -- Do not return external permanent URLs or private content before renderer exists.
   raise exception using errcode='P0001',message='Digital gift viewing is unavailable until the artifact renderer is integrated.';

 elsif p_action='jobs.schedule' then
   update foreverlink_private.jobs set status='failed',lease_until=null,lease_token=null,finished_at=v_now,last_error='Worker lease expired after final attempt.' where status='running' and lease_until<v_now and attempts>=max_attempts;
   -- Hosting access cutoff is calculated on every read, independent of this sweep.
   insert into foreverlink_private.jobs(kind,order_id,dedupe_key,available_at)
   select 'content.delete',o.id,'delete:'||o.id,(select greatest(v_now,coalesce(max(upload_expires_at),v_now)) from foreverlink_private.uploads where order_id=o.id and status<>'deleted') from foreverlink_private.orders o where o.content_deleted_at is null and o.retention_until<=v_now and (o.released_at is not null or o.fulfilment_status='cancelled')
   on conflict(dedupe_key) do nothing;
   -- Abandoned drafts retain private content for 30 days; pending signed uploads
   -- expire long before the worker performs their deletion.
   insert into foreverlink_private.jobs(kind,order_id,dedupe_key,available_at)
   select 'content.delete',o.id,'delete:'||o.id,(select greatest(v_now,coalesce(max(upload_expires_at),v_now)) from foreverlink_private.uploads where order_id=o.id and status<>'deleted') from foreverlink_private.orders o where o.content_deleted_at is null and o.fulfilment_status='draft' and o.created_at<v_now-interval '30 days'
   on conflict(dedupe_key) do nothing;
   insert into foreverlink_private.jobs(kind,order_id,dedupe_key,payload)
   select 'upload.delete',f.order_id,'upload-delete:'||f.id,jsonb_build_object('upload_id',f.id) from foreverlink_private.uploads f where f.status='pending' and f.created_at<v_now-interval '1 day'
   on conflict(dedupe_key) do nothing;
   return jsonb_build_object('scheduled',true);

 elsif p_action='jobs.claim' then
   v_limit:=greatest(1,least(coalesce((p_payload->>'limit')::integer,10),50));
   with candidates as (
     select id from foreverlink_private.jobs where ((status='pending' and available_at<=v_now) or (status='running' and lease_until<v_now)) and kind in ('content.delete','upload.delete','notification.custom_release','notification.gift_ready','notification.payment_confirmed') and attempts<max_attempts order by available_at,id for update skip locked limit v_limit
   ), claimed as (
     update foreverlink_private.jobs j set status='running',lease_until=v_now+interval '5 minutes',lease_token=gen_random_uuid(),attempts=attempts+1 from candidates c where j.id=c.id returning j.*
   ) select coalesce(jsonb_agg(jsonb_build_object('id',id,'kind',kind,'order_id',order_id,'payload',payload,'attempts',attempts,'lease_token',lease_token,'lease_until',lease_until)),'[]'::jsonb) into result from claimed;
   return jsonb_build_object('jobs',result);

 elsif p_action in ('jobs.prepare','jobs.dispatch','jobs.finish') then
   select * into j from foreverlink_private.jobs where id=(p_payload->>'job_id')::uuid for update;
   if not found or j.status<>'running' or j.lease_until is null or j.lease_token is null or j.lease_until<=v_now or j.lease_token is distinct from (p_payload->>'lease_token')::uuid then raise exception using errcode='P0001',message='Job lease is invalid or expired.'; end if;
   if j.kind not in ('content.delete','upload.delete','notification.custom_release','notification.gift_ready','notification.payment_confirmed') then raise exception using errcode='P0001',message='Job kind is not implemented.'; end if;
   select * into o from foreverlink_private.orders where id=j.order_id for update;
   if p_action='jobs.dispatch' then
     if j.kind not like 'notification.%' or not exists(select 1 from foreverlink_private.delivery_attempts where job_id=j.id and attempt_number=j.attempts and status='prepared') or exists(select 1 from foreverlink_private.delivery_attempts where job_id=j.id and status in ('accepted','sending','uncertain')) then raise exception using errcode='P0001',message='Notification dispatch requires reconciliation or a prepared attempt.'; end if;
     if j.kind in ('notification.custom_release','notification.gift_ready') and (o.released_at is null or o.expires_at<=v_now or o.content_deleted_at is not null or o.content_cleanup_started_at is not null) then raise exception using errcode='P0001',message='This released gift is unavailable for notification.'; end if;
     update foreverlink_private.delivery_attempts set status='sending' where job_id=j.id and attempt_number=j.attempts and status='prepared';
     return jsonb_build_object('dispatch_authorized',true);
   end if;
   if p_action='jobs.prepare' then
     if j.kind='content.delete' then
       if o.content_deleted_at is not null then return jsonb_build_object('already_deleted',true,'paths','[]'::jsonb); end if;
       if not ((o.retention_until<=v_now and (o.released_at is not null or o.fulfilment_status='cancelled')) or (o.fulfilment_status='draft' and o.created_at<v_now-interval '30 days')) then raise exception using errcode='P0001',message='Content retention changed; deletion is no longer due.'; end if;
       if exists(select 1 from foreverlink_private.uploads where order_id=o.id and status<>'deleted' and upload_expires_at>v_now) then raise exception using errcode='P0001',message='A live upload capability must expire before cleanup.'; end if;
       -- Irreversible cleanup fence. Renewal/transfer locks on this order cannot
       -- commit after this point, even if Storage deletion needs a later retry.
       update foreverlink_private.orders set content_cleanup_started_at=coalesce(content_cleanup_started_at,v_now) where id=o.id;
       return jsonb_build_object('paths',coalesce((select jsonb_agg(jsonb_build_object('bucket',bucket,'path',path)) from (
         select bucket,path from foreverlink_private.uploads where order_id=o.id and status<>'deleted'
         union select bucket_id,name from storage.objects where bucket_id='foreverlink-artifacts' and name like 'orders/'||o.id::text||'/%'
       ) files),'[]'::jsonb));
     elsif j.kind='upload.delete' then
       select * into f from foreverlink_private.uploads where id=(j.payload->>'upload_id')::uuid and order_id=o.id for update;
       if not found or f.status='deleted' then return jsonb_build_object('already_deleted',true,'paths','[]'::jsonb); end if;
       if f.upload_expires_at>v_now then raise exception using errcode='P0001',message='The upload capability has not expired yet.'; end if;
       if f.status not in ('pending','delete_pending') then raise exception using errcode='P0001',message='The upload is still in use.'; end if;
       update foreverlink_private.uploads set status='delete_pending' where id=f.id;
       return jsonb_build_object('paths',jsonb_build_array(jsonb_build_object('bucket',f.bucket,'path',f.path)));
     elsif j.kind like 'notification.%' then
       if o.content_deleted_at is not null then raise exception using errcode='P0001',message='Notification order content is unavailable.'; end if;
       v_channel:=j.payload->>'channel';
       if v_channel is null or v_channel not in ('email','whatsapp') then raise exception using errcode='P0001',message='Notification has no supported channel.'; end if;
       if j.kind='notification.custom_release' then
         select * into t from foreverlink_private.custom_tickets where order_id=o.id;
         if t.released_at is null or not (t.notification_channels ? (j.payload->>'channel')) then raise exception using errcode='P0001',message='Custom release notification is not authorized.'; end if;
         delivery:=t.notification_delivery;
       else delivery:=o.operational_delivery; end if;
       if j.kind in ('notification.custom_release','notification.gift_ready') and (o.released_at is null or o.expires_at<=v_now) then raise exception using errcode='P0001',message='Gift ready notification requires an actively released gift.'; end if;
       if j.kind='notification.payment_confirmed' and (o.paid_at is null or not exists(select 1 from foreverlink_private.payments where order_id=o.id and status='captured')) then raise exception using errcode='P0001',message='A payment confirmation requires verified payment.'; end if;
       v_destination:=delivery->>v_channel;
       if nullif(btrim(v_destination),'') is null or (v_channel='email' and v_destination !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$') or (v_channel='whatsapp' and v_destination !~ '^\+[1-9][0-9]{7,14}$') then raise exception using errcode='P0001',message='Notification destination is unavailable.'; end if;
       -- An attempt snapshots destination before network I/O. A stable provider
       -- idempotency key prevents a worker retry from generating another send.
       insert into foreverlink_private.delivery_attempts(order_id,channel,purpose,status,destination_snapshot,job_id,attempt_number)
       values(o.id,v_channel,j.kind,'prepared',jsonb_build_object('destination',v_destination),j.id,j.attempts) on conflict(job_id,attempt_number) where job_id is not null do nothing;
       select id,destination_snapshot->>'destination' into v_attempt,v_destination from foreverlink_private.delivery_attempts where job_id=j.id and attempt_number=j.attempts;
       return jsonb_build_object('delivery_attempt_id',v_attempt,'idempotency_key','fl-job-'||j.id,'delivery',jsonb_build_object('channel',v_channel,'destination',v_destination,'order_reference',o.reference,'purpose',j.kind));
     end if;
     raise exception using errcode='P0001',message='Job kind is not implemented.';
   end if;
   if jsonb_typeof(p_payload->'success') is distinct from 'boolean' then raise exception using errcode='P0001',message='A job outcome is required.'; end if;
   success:=(p_payload->>'success')::boolean;
   if success and j.kind='content.delete' then
     if o.content_deleted_at is null and o.content_cleanup_started_at is null then raise exception using errcode='P0001',message='Cleanup was not prepared.'; end if;
     -- API must have successfully deleted every referenced Storage object first.
     if exists(select 1 from storage.objects so join foreverlink_private.uploads f on f.bucket=so.bucket_id and f.path=so.name where f.order_id=o.id) or exists(select 1 from storage.objects where bucket_id='foreverlink-artifacts' and name like 'orders/'||o.id::text||'/%') then raise exception using errcode='P0001',message='Storage content still exists; retry deletion before completion.'; end if;
     update foreverlink_private.personalizations set data='{}',pin_hash=null,updated_at=v_now where order_id=o.id;
     update foreverlink_private.uploads set status='deleted',deleted_at=coalesce(deleted_at,v_now) where order_id=o.id;
     update foreverlink_private.artifacts set private_payload=null,media_manifest=null,artifact_url=null,share_token_hash=null,output_path=null,deleted_at=coalesce(deleted_at,v_now),access_epoch=access_epoch+1 where order_id=o.id;
     update foreverlink_private.orders set final_artifact_url=null,final_artifact_version=null,original_delivery='{}',operational_delivery='{}',content_deleted_at=coalesce(content_deleted_at,v_now) where id=o.id;
     update foreverlink_private.order_transfer_codes set state='revoked',revoked_at=v_now where order_id=o.id and state='active';
     update foreverlink_private.free_reservations set status='released' where order_id=o.id and status='reserved';
   elsif success and j.kind='upload.delete' then
     select * into f from foreverlink_private.uploads where id=(j.payload->>'upload_id')::uuid for update;
     if exists(select 1 from storage.objects where bucket_id=f.bucket and name=f.path) then raise exception using errcode='P0001',message='Storage upload still exists.'; end if;
     update foreverlink_private.uploads set status='deleted',deleted_at=v_now where id=f.id;
   elsif j.kind like 'notification.%' then
     if success and (nullif(btrim(p_payload->>'provider_reference'),'') is null or nullif(p_payload->>'accepted_at','') is null) then raise exception using errcode='P0001',message='Provider acceptance evidence is required.'; end if;
     if success and ((p_payload->>'accepted_at')::timestamptz>v_now+interval '1 minute' or (p_payload->>'accepted_at')::timestamptz<j.created_at or not exists(select 1 from foreverlink_private.delivery_attempts where job_id=j.id and attempt_number=j.attempts and status='sending')) then raise exception using errcode='P0001',message='An authorized dispatch and valid acceptance time are required.'; end if;
     update foreverlink_private.delivery_attempts set status=case when success then 'accepted' when coalesce((p_payload->>'_uncertain')::boolean,false) then 'uncertain' else 'failed' end,provider_reference=case when success then p_payload->>'provider_reference' end,accepted_at=case when success then (p_payload->>'accepted_at')::timestamptz end where job_id=j.id and attempt_number=j.attempts and status in ('prepared','sending');
     if success and j.kind='notification.gift_ready' then
       if o.released_at is null or o.expires_at<=v_now or o.content_deleted_at is not null then raise exception using errcode='P0001',message='Gift is no longer available for delivery.'; end if;
       update foreverlink_private.orders set delivered_at=coalesce(delivered_at,(p_payload->>'accepted_at')::timestamptz),fulfilment_status='delivered' where id=o.id;
       update foreverlink_private.free_reservations set status='consumed',consumed_at=coalesce(consumed_at,(p_payload->>'accepted_at')::timestamptz) where order_id=o.id and status='reserved';
     end if;
   end if;
   update foreverlink_private.jobs set status=case when success then 'succeeded' when coalesce((p_payload->>'_uncertain')::boolean,false) or attempts>=max_attempts then 'failed' else 'pending' end,
     available_at=case when success then available_at else v_now+least(interval '24 hours',interval '1 minute'*power(2,attempts)) end,
     lease_until=null,lease_token=null,finished_at=case when success or coalesce((p_payload->>'_uncertain')::boolean,false) or attempts>=max_attempts then v_now end,last_error=case when success then null else left(coalesce(p_payload->>'error','Worker operation failed.'),500) end where id=j.id;
   return jsonb_build_object('job',jsonb_build_object('id',j.id,'success',success));

 elsif p_action='admin.jobs.retry' then
   select * into j from foreverlink_private.jobs where id=(p_payload->>'job_id')::uuid for update;
   if not found or j.kind not in ('content.delete','upload.delete','notification.custom_release','notification.gift_ready','notification.payment_confirmed') or j.status<>'failed' then raise exception using errcode='P0001',message='This job cannot be retried.'; end if;
   if exists(select 1 from foreverlink_private.delivery_attempts where job_id=j.id and status in ('accepted','sending','uncertain')) then raise exception using errcode='P0001',message='An accepted or ambiguous notification requires provider reconciliation before retry.'; end if;
   update foreverlink_private.jobs set status='pending',max_attempts=greatest(max_attempts,attempts)+6,available_at=v_now,last_error=null,finished_at=null where id=j.id;
   insert into foreverlink_private.admin_activity(actor_id,action,target_id) values(p_actor,p_action,j.id::text);
   return jsonb_build_object('queued',true);

 elsif p_action='support.list' then
   return jsonb_build_object('requests',coalesce((select jsonb_agg(jsonb_build_object('id',id,'reference',reference,'subject',subject,'message',message,'status',status,'order_reference',order_reference,'created_at',created_at) order by created_at desc) from foreverlink_private.support_requests where customer_id=p_actor),'[]'::jsonb));
 end if;
 -- Existing read/support/custom-notification/cancellation contracts reuse the
 -- same private boundary and updated explicit projections.
 return public.fl_backend(p_action,p_actor,p_payload);
exception
 when invalid_text_representation or numeric_value_out_of_range or invalid_parameter_value or null_value_not_allowed then raise exception using errcode='P0001',message='Invalid request values.';
 when check_violation or not_null_violation then raise exception using errcode='P0001',message='Request violates the supported business constraints.';
 when unique_violation then raise exception using errcode='P0001',message='Request conflicts with an existing record.';
end $$;


update foreverlink_private.jobs j set available_at=greatest(available_at,coalesce((select max(upload_expires_at) from foreverlink_private.uploads where order_id=j.order_id and status<>'deleted'),available_at)) where j.kind='content.delete' and j.status='pending';
