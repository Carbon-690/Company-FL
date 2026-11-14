-- WhatsApp gift jobs notify the operator by email. Email receipts are transport
-- facts only; an authenticated administrator separately records a manual send.
alter table foreverlink_private.jobs add column manual_sent_at timestamptz;
alter table foreverlink_private.jobs add column manual_sent_by uuid references auth.users(id) on delete set null;

create or replace function foreverlink_private.bind_delivery_job() returns trigger language plpgsql set search_path='' as $$
declare o foreverlink_private.orders%rowtype; a foreverlink_private.artifacts%rowtype; ch text; dest text;
begin
 if new.kind not in ('notification.gift_ready','notification.payment_confirmed') then return new; end if;
 select * into o from foreverlink_private.orders where id=new.order_id;
 ch:=coalesce(new.payload->>'channel',case when new.kind='notification.payment_confirmed' then 'email' end);
 if new.kind='notification.payment_confirmed' then
  ch:='email'; select email into dest from auth.users where id=o.purchaser_id and email_confirmed_at is not null and not coalesce(is_anonymous,false);
 else dest:=o.operational_delivery->>ch; end if;
 select * into a from foreverlink_private.artifacts where order_id=o.id;
 new.payload:=new.payload||jsonb_build_object('channel',ch);
 new.delivery_binding:=jsonb_build_object('revision',o.delivery_revision,'destination',dest,'artifact_id',a.id,'template_key',o.template_key,'template_version',o.template_version,'release_identity',a.template_release_identity)
  ||case when new.kind='notification.gift_ready' and ch='whatsapp' then jsonb_build_object('delivery_mode','manual_whatsapp','operator_email','rudr137p@gmail.com') else '{}'::jsonb end;
 return new;
end $$;

-- Migrate only definitely unsent requests. Accepted/ambiguous sends retain their
-- original immutable binding and reconciliation requirement. No channel is enabled.
alter table foreverlink_private.jobs disable trigger fl_delivery_binding_immutable;
update foreverlink_private.jobs j set delivery_binding=(delivery_binding-'message_template')||jsonb_build_object('delivery_mode','manual_whatsapp','operator_email','rudr137p@gmail.com'),
 status=case when status='awaiting_configuration' then 'pending' else status end,
 last_error=case when status='awaiting_configuration' then null else last_error end
where kind='notification.gift_ready' and payload->>'channel'='whatsapp' and status in ('pending','failed','awaiting_configuration')
 and not exists(select 1 from foreverlink_private.delivery_attempts d where d.job_id=j.id and (d.provider_reference is not null or d.status in ('sending','uncertain','accepted','delivered')));
alter table foreverlink_private.jobs enable trigger fl_delivery_binding_immutable;

-- Checked, surgical updates retain the existing payment/release/lease/Vault and
-- retry controls. Unexpected upstream definitions abort this migration.
create function pg_temp.fl_manual_patch(target regprocedure,old_text text,new_text text) returns void language plpgsql as $$
declare definition text:=pg_get_functiondef(target);
begin
 if (length(definition)-length(replace(definition,old_text,'')))/length(old_text)<>1 then raise exception 'Unexpected manual delivery patch target: %',target; end if;
 execute replace(definition,old_text,new_text);
end $$;

select pg_temp.fl_manual_patch('public.fl_production_before_delivery_controls(text,uuid,jsonb)'::regprocedure,
 $old$if v_channel='whatsapp' and not foreverlink_private.delivery_opted_in(o.id,(j.delivery_binding->>'revision')::integer,v_destination) then$old$,
 $new$if v_channel='whatsapp' and j.delivery_binding->>'delivery_mode' is distinct from 'manual_whatsapp' and not foreverlink_private.delivery_opted_in(o.id,(j.delivery_binding->>'revision')::integer,v_destination) then$new$);

do $patch$
declare definition text:=pg_get_functiondef('public.fl_production_before_delivery_controls(text,uuid,jsonb)'::regprocedure); old_text text;
begin
 select line into old_text from regexp_split_to_table(definition,E'\n') line where line like '%if jsonb_typeof(v_template)%supported gift message template%';
 if old_text is null then raise exception 'Missing gift template validation.'; end if;
 perform pg_temp.fl_manual_patch('public.fl_production_before_delivery_controls(text,uuid,jsonb)'::regprocedure,old_text,
  $new$     if j.delivery_binding->>'delivery_mode'='manual_whatsapp' then
      if v_template is distinct from '{"version":"manual-whatsapp-v1"}'::jsonb then raise exception using errcode='P0001',message='A supported manual WhatsApp template is required.'; end if;
     else
  $new$||old_text||E'\n     end if;');
end $patch$;

select pg_temp.fl_manual_patch('public.fl_production_before_delivery_controls(text,uuid,jsonb)'::regprocedure,
 $old$values(o.id,v_channel,j.kind,'prepared',jsonb_build_object('destination',v_destination),j.id,j.attempts)$old$,
 $new$values(o.id,case when j.delivery_binding->>'delivery_mode'='manual_whatsapp' then 'email' else v_channel end,j.kind,'prepared',jsonb_build_object('destination',case when j.delivery_binding->>'delivery_mode'='manual_whatsapp' then j.delivery_binding->>'operator_email' else v_destination end),j.id,j.attempts)$new$);

select pg_temp.fl_manual_patch('public.fl_production_before_delivery_controls(text,uuid,jsonb)'::regprocedure,
 $old$jsonb_build_object('channel',v_channel,'destination',v_destination,'order_reference',o.reference,'purpose',j.kind)$old$,
 $new$jsonb_build_object('channel',case when j.delivery_binding->>'delivery_mode'='manual_whatsapp' then 'email' else v_channel end,'destination',case when j.delivery_binding->>'delivery_mode'='manual_whatsapp' then j.delivery_binding->>'operator_email' else v_destination end,'order_reference',o.reference,'purpose',j.kind)$new$);

select pg_temp.fl_manual_patch('public.fl_production_before_delivery_controls(text,uuid,jsonb)'::regprocedure,
 $old$jsonb_build_object('gift_url',r.base_url||'#gift='||v_token,'message_template',v_template)$old$,
 $new$jsonb_build_object('gift_url',r.base_url||'#gift='||v_token,'message_template',v_template,'recipient_name',a.private_payload->>'recipient','sender_name',a.private_payload->>'sender','gift_title',o.product_title)
  ||case when j.delivery_binding->>'delivery_mode'='manual_whatsapp' then jsonb_build_object('whatsapp_destination',v_destination,'delivery_revision',o.delivery_revision) else '{}'::jsonb end$new$);

select pg_temp.fl_manual_patch('public.fl_delivery_before_receipt_inbox(text,uuid,jsonb)'::regprocedure,
 $old$if j.kind in ('notification.gift_ready','notification.custom_release') then$old$,
 $new$if j.kind in ('notification.gift_ready','notification.custom_release') and j.delivery_binding->>'delivery_mode' is distinct from 'manual_whatsapp' then$new$);

-- Manual admission must not wake unrelated legacy WhatsApp API notices.
select pg_temp.fl_manual_patch('public.fl_production(text,uuid,jsonb)'::regprocedure,
 $old$and (kind not like 'notification.%' or channels ? coalesce(payload->>'channel','email'))$old$,
 $new$and (kind not like 'notification.%' or channels ? coalesce(payload->>'channel','email')) and (coalesce(payload->>'channel','email')<>'whatsapp' or kind='notification.gift_ready')$new$);

-- The email attempt can be delivered while logical WhatsApp work is still pending.
alter function foreverlink_private.order_projection(foreverlink_private.orders,uuid,boolean,boolean) rename to order_projection_before_manual_whatsapp;
create function foreverlink_private.order_projection(p foreverlink_private.orders,actor uuid,is_admin boolean default false,checkout_access boolean default false) returns jsonb language plpgsql stable set search_path='' as $$
declare result jsonb; j foreverlink_private.jobs%rowtype; d foreverlink_private.delivery_attempts%rowtype; state text;
begin
 result:=foreverlink_private.order_projection_before_manual_whatsapp(p,actor,is_admin,checkout_access);
 if not (is_admin or p.current_owner_id=actor) or not (result?'delivery_status') then return result; end if;
 select * into j from foreverlink_private.jobs where order_id=p.id and kind='notification.gift_ready' and payload->>'channel'='whatsapp' and (delivery_binding->>'revision')::integer=p.delivery_revision order by created_at desc,id desc limit 1;
 if j.delivery_binding->>'delivery_mode' is distinct from 'manual_whatsapp' then return result; end if;
 select * into d from foreverlink_private.delivery_attempts where job_id=j.id order by attempt_number desc,created_at desc limit 1;
 state:=case when p.released_at is not null and not foreverlink_private.gift_viewable(p) then 'cancelled'
  when j.manual_sent_at is not null then 'manually_sent'
  when d.status in ('sending','uncertain') then case when d.status='sending' and (j.lease_until is null or j.lease_until<=now()) then 'uncertain' else d.status end
  when d.failed_at is not null or j.status='failed' then 'failed'
  when d.accepted_at is not null then 'awaiting_manual_delivery' else 'queued' end;
 return jsonb_set(result,'{delivery_status}',coalesce((select jsonb_agg(case when item->>'channel'='whatsapp' then item||jsonb_build_object('status',state,'delivery_mode','manual_whatsapp','accepted_at',null,'delivered_at',null,'manual_sent_at',j.manual_sent_at) else item end) from jsonb_array_elements(result->'delivery_status') item),'[]'::jsonb));
end $$;
revoke all on function foreverlink_private.order_projection_before_manual_whatsapp(foreverlink_private.orders,uuid,boolean,boolean),foreverlink_private.order_projection(foreverlink_private.orders,uuid,boolean,boolean) from public,anon,authenticated,service_role;

alter function public.fl_production(text,uuid,jsonb) rename to fl_production_before_manual_whatsapp;
revoke all on function public.fl_production_before_manual_whatsapp(text,uuid,jsonb) from public,anon,authenticated,service_role;
create function public.fl_production(p_action text,p_actor uuid default null,p_payload jsonb default '{}') returns jsonb language plpgsql security definer set search_path='' as $$
declare j foreverlink_private.jobs%rowtype; o foreverlink_private.orders%rowtype; v_now timestamptz:=clock_timestamp();
begin
 if p_action='admin.delivery.mark_sent' then
  if p_actor is null or not exists(select 1 from foreverlink_private.admin_users au join auth.users u on u.id=au.user_id where au.user_id=p_actor and au.enabled and u.email is not null and u.email_confirmed_at is not null and not coalesce(u.is_anonymous,false)) then raise exception using errcode='P0001',message='Administrator access is required.'; end if;
  select * into j from foreverlink_private.jobs where id=(p_payload->>'job_id')::uuid for update;
  if not found or j.kind<>'notification.gift_ready' or j.delivery_binding->>'delivery_mode' is distinct from 'manual_whatsapp' then raise exception using errcode='P0001',message='Manual WhatsApp request not found.'; end if;
  select * into o from foreverlink_private.orders where id=j.order_id for update;
  if (j.delivery_binding->>'revision')::integer is distinct from o.delivery_revision or j.delivery_binding->>'destination' is distinct from o.operational_delivery->>'whatsapp' then raise exception using errcode='P0001',message='This delivery was superseded by a contact revision.'; end if;
  if j.manual_sent_at is not null then return jsonb_build_object('marked_sent',true,'duplicate',true); end if;
  if not foreverlink_private.gift_viewable(o) then raise exception using errcode='P0001',message='This gift is unavailable for manual delivery.'; end if;
  if j.status<>'succeeded' or not exists(select 1 from foreverlink_private.delivery_attempts where job_id=j.id and channel='email' and accepted_at is not null) then raise exception using errcode='P0001',message='Wait for the manual delivery request email to be accepted.'; end if;
  update foreverlink_private.jobs set manual_sent_at=v_now,manual_sent_by=p_actor where id=j.id;
  insert into foreverlink_private.admin_activity(actor_id,action,target_id,details) values(p_actor,p_action,j.id::text,jsonb_build_object('order_id',o.id,'revision',o.delivery_revision,'destination_masked',foreverlink_private.mask_delivery('whatsapp',j.delivery_binding->>'destination')));
  return jsonb_build_object('marked_sent',true,'manual_sent_at',v_now);
 end if;
 if p_action='delivery.resend' and p_payload->>'channel'='whatsapp'
  and not exists(select 1 from foreverlink_private.delivery_requests where order_id=(p_payload->>'order_id')::uuid and request_key=p_payload->>'request_key')
  and exists(select 1 from foreverlink_private.jobs j2 join foreverlink_private.orders o2 on o2.id=j2.order_id where o2.id=(p_payload->>'order_id')::uuid and o2.current_owner_id=p_actor and j2.delivery_binding->>'delivery_mode'='manual_whatsapp' and (j2.delivery_binding->>'revision')::integer=o2.delivery_revision and j2.status='succeeded' and j2.manual_sent_at is null and exists(select 1 from foreverlink_private.delivery_attempts where job_id=j2.id and accepted_at is not null and failed_at is null)) then
  raise exception using errcode='P0001',message='WhatsApp delivery is awaiting manual sending.';
 end if;
 return public.fl_production_before_manual_whatsapp(p_action,p_actor,p_payload);
exception when invalid_text_representation then raise exception using errcode='P0001',message='Invalid manual delivery request.';
end $$;
revoke all on function public.fl_production(text,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.fl_production(text,uuid,jsonb) to service_role;

alter function public.fl_operations(text,uuid,jsonb) rename to fl_operations_before_manual_whatsapp;
revoke all on function public.fl_operations_before_manual_whatsapp(text,uuid,jsonb) from public,anon,authenticated,service_role;
create function public.fl_operations(p_action text,p_actor uuid default null,p_payload jsonb default '{}') returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb;
begin
 result:=public.fl_operations_before_manual_whatsapp(p_action,p_actor,p_payload);
 if p_action='admin.operations' then
  result:=jsonb_set(result,'{jobs}',coalesce((select jsonb_agg(item||jsonb_build_object('delivery_mode',j.delivery_binding->>'delivery_mode','manual_sent_at',j.manual_sent_at,'order_reference',o.reference,
   'can_mark_sent',j.delivery_binding->>'delivery_mode'='manual_whatsapp' and j.status='succeeded' and j.manual_sent_at is null and (j.delivery_binding->>'revision')::integer=o.delivery_revision and foreverlink_private.gift_viewable(o) and exists(select 1 from foreverlink_private.delivery_attempts where job_id=j.id and channel='email' and accepted_at is not null)))
   from jsonb_array_elements(result->'jobs') item join foreverlink_private.jobs j on j.id=(item->>'id')::uuid left join foreverlink_private.orders o on o.id=j.order_id),'[]'::jsonb));
  result:=jsonb_set(result,'{delivery_attempts}',coalesce((select jsonb_agg(item||jsonb_build_object('delivery_mode',j.delivery_binding->>'delivery_mode')) from jsonb_array_elements(result->'delivery_attempts') item join foreverlink_private.jobs j on j.id=(item->>'job_id')::uuid),'[]'::jsonb));
 end if;
 return result;
end $$;
revoke all on function public.fl_operations(text,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.fl_operations(text,uuid,jsonb) to service_role;
