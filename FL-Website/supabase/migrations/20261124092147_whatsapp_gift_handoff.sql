-- The email can be retained, so resolve the chat only after checking the live
-- order and job. Keep the review projection free of bearer URLs.
create function foreverlink_private.admin_whatsapp_task(p_actor uuid,p_payload jsonb)
returns jsonb language plpgsql stable set search_path='' as $$
declare
 j foreverlink_private.jobs%rowtype;
 o foreverlink_private.orders%rowtype;
 task_status text;
 task jsonb;
 gift_url text;
begin
 if not exists(
  select 1 from foreverlink_private.admin_users a join auth.users u on u.id=a.user_id
  where a.user_id=p_actor and a.enabled and u.email is not null
   and u.email_confirmed_at is not null and not coalesce(u.is_anonymous,false)
 ) then
  raise exception using errcode='P0001',message='Administrator access is required.';
 end if;
 if coalesce(p_payload->>'intent','') not in ('review','open') then
  raise exception using errcode='P0001',message='Choose a WhatsApp task action.';
 end if;

 select * into j from foreverlink_private.jobs where id=(p_payload->>'job_id')::uuid;
 if not found or j.kind<>'notification.gift_ready'
  or j.payload->>'channel' is distinct from 'whatsapp'
  or j.delivery_binding->>'delivery_mode' is distinct from 'manual_whatsapp'
  or j.delivery_binding#>>'{message_template,version}' is distinct from 'manual-whatsapp-v2' then
  raise exception using errcode='P0001',message='This WhatsApp task is no longer available. Return to Operations.';
 end if;

 select * into o from foreverlink_private.orders where id=j.order_id;
 if not found or (j.delivery_binding->>'revision')::integer is distinct from o.delivery_revision
  or j.delivery_binding->>'destination' is distinct from o.operational_delivery->>'whatsapp'
  or j.id is distinct from (
   select latest.id from foreverlink_private.jobs latest
   where latest.order_id=o.id and latest.kind='notification.gift_ready'
    and latest.payload->>'channel'='whatsapp' and (latest.delivery_binding->>'revision')::integer=o.delivery_revision
   order by latest.created_at desc,latest.id desc limit 1
  ) then
  raise exception using errcode='P0001',message='This WhatsApp request is no longer current. Open the latest request.';
 end if;
 if not foreverlink_private.gift_viewable(o) then
  raise exception using errcode='P0001',message='This gift is no longer available for manual delivery.';
 end if;

 if j.manual_sent_at is not null then
  task_status:='sent';
 elsif j.status='succeeded' and exists(
  select 1 from foreverlink_private.delivery_attempts d
  where d.job_id=j.id and d.channel='email' and d.accepted_at is not null and d.failed_at is null
 ) then
  task_status:='ready';
 elsif j.status='failed' or exists(
  select 1 from foreverlink_private.delivery_attempts d
  where d.job_id=j.id and d.channel='email' and d.failed_at is not null
 ) then
  raise exception using errcode='P0001',message='The operator email needs recovery. Review the delivery attempt in Operations.';
 else
  task_status:='pending';
 end if;

 task:=jsonb_build_object(
  'status',task_status,'order_reference',o.reference,'gift_title',o.product_title,
  'purchaser_first_name',j.delivery_binding#>>'{message_template,purchaser_first_name}',
  'whatsapp_destination',j.delivery_binding->>'destination','delivery_revision',o.delivery_revision,
  'has_qr_card',j.delivery_binding#>>'{message_template,qr_template}' is not null,
  'manual_sent_at',j.manual_sent_at
 );
 if p_payload->>'intent'='review' then return task; end if;
 if task_status<>'ready' then
  raise exception using errcode='P0001',message='This WhatsApp request is no longer ready to send. Refresh the task.';
 end if;

 select r.base_url||'#gift='||v.decrypted_secret into gift_url
 from foreverlink_private.artifacts a
 join foreverlink_private.template_releases r on r.template_key=o.template_key and r.template_version=o.template_version
 join vault.decrypted_secrets v on v.id=a.token_secret_id
 where a.id=(j.delivery_binding->>'artifact_id')::uuid and a.order_id=o.id
  and a.deleted_at is null and a.released_at is not null and a.delivery_mode='dynamic_template'
  and r.enabled and r.release_identity=a.template_release_identity
  and j.delivery_binding->>'release_identity'=a.template_release_identity
  and j.delivery_binding->>'template_key'=o.template_key
  and (j.delivery_binding->>'template_version')::integer=o.template_version
  and encode(extensions.digest(v.decrypted_secret,'sha256'),'hex')=a.share_token_hash;
 if gift_url is null then
  raise exception using errcode='P0001',message='The prepared gift link is unavailable.';
 end if;
 return task||jsonb_build_object('gift_url',gift_url);
end $$;

revoke all on function foreverlink_private.admin_whatsapp_task(uuid,jsonb) from public,anon,authenticated,service_role;

create function pg_temp.fl_patch_whatsapp_handoff(target regprocedure,old_text text,new_text text)
returns void language plpgsql as $$
declare definition text:=pg_get_functiondef(target);
begin
 if (length(definition)-length(replace(definition,old_text,'')))/length(old_text)<>1 then
  raise exception 'Unexpected WhatsApp handoff patch target: %',target;
 end if;
 execute replace(definition,old_text,new_text);
end $$;

-- Bind the first name alongside the renderer version and QR card. Subsequent
-- attempts keep that greeting even when the profile or selector changes.
select pg_temp.fl_patch_whatsapp_handoff('public.fl_production_before_delivery_controls(text,uuid,jsonb)',
 $old$if v_template is distinct from '{"version":"manual-whatsapp-v1"}'::jsonb then$old$,
 $new$if v_template is distinct from '{"version":"manual-whatsapp-v1"}'::jsonb
       and v_template is distinct from '{"version":"manual-whatsapp-v2"}'::jsonb
       and not (j.delivery_binding?'message_template' and jsonb_typeof(v_template) is not distinct from 'object'
        and (v_template-'purchaser_first_name') is not distinct from '{"version":"manual-whatsapp-v2"}'::jsonb) then$new$);

select pg_temp.fl_patch_whatsapp_handoff('public.fl_production_before_delivery_controls(text,uuid,jsonb)',
 $old$update foreverlink_private.jobs set delivery_binding=delivery_binding||jsonb_build_object('message_template',v_template) where id=j.id;$old$,
 $new$if v_template->>'version'='manual-whatsapp-v2' then
       v_template:=v_template||jsonb_build_object('purchaser_first_name',(
        select nullif(split_part(btrim(regexp_replace(p.display_name,'[[:space:][:cntrl:]]+',' ','g')),' ',1),'')
        from public.profiles p where p.id=o.purchaser_id
       ));
      end if;
      update foreverlink_private.jobs set delivery_binding=delivery_binding||jsonb_build_object('message_template',v_template) where id=j.id;$new$);

select pg_temp.fl_patch_whatsapp_handoff('public.fl_production_before_delivery_controls(text,uuid,jsonb)',
 $old$jsonb_build_object('whatsapp_destination',v_destination,'delivery_revision',o.delivery_revision)$old$,
 $new$jsonb_build_object('whatsapp_destination',v_destination,'delivery_revision',o.delivery_revision)
  ||case when v_template->>'version'='manual-whatsapp-v2' then jsonb_build_object('job_id',j.id) else '{}'::jsonb end$new$);

select pg_temp.fl_patch_whatsapp_handoff('public.fl_production_before_guest_journey(text,uuid,jsonb)',
 $old$if p_action='admin.delivery.mark_sent' then$old$,
 $new$if p_action='admin.delivery.whatsapp_task' then
  return foreverlink_private.admin_whatsapp_task(p_actor,p_payload);
 end if;
 if p_action='admin.delivery.mark_sent' then$new$);

select pg_temp.fl_patch_whatsapp_handoff('public.fl_production_before_guest_journey(text,uuid,jsonb)',
 $old$update foreverlink_private.jobs set manual_sent_at=v_now,manual_sent_by=p_actor where id=j.id;$old$,
 $new$if j.delivery_binding#>>'{message_template,version}'='manual-whatsapp-v2' then
   if foreverlink_private.admin_whatsapp_task(p_actor,jsonb_build_object('job_id',j.id,'intent','review'))->>'status' is distinct from 'ready' then
    raise exception using errcode='P0001',message='This WhatsApp request is no longer ready to mark as sent.';
   end if;
  end if;
  update foreverlink_private.jobs set manual_sent_at=v_now,manual_sent_by=p_actor where id=j.id;$new$);

select pg_temp.fl_patch_whatsapp_handoff('public.fl_operations(text,uuid,jsonb)',
 $old$'can_mark_sent',j.delivery_binding->>'delivery_mode'='manual_whatsapp'$old$,
 $new$'whatsapp_task',coalesce(j.delivery_binding#>>'{message_template,version}'='manual-whatsapp-v2',false),
   'can_mark_sent',j.delivery_binding->>'delivery_mode'='manual_whatsapp'$new$);

select pg_temp.fl_patch_whatsapp_handoff('foreverlink_private.guard_delivery_binding()',
 $old$new.delivery_binding=old.delivery_binding-'destination'$old$,
 $new$new.delivery_binding=((old.delivery_binding-'destination')#-'{message_template,purchaser_first_name}')$new$);

select pg_temp.fl_patch_whatsapp_handoff('foreverlink_private.cleanup_delivery_contacts()',
 $old$set delivery_binding=delivery_binding-'destination' where order_id=new.id and delivery_binding?'destination';$old$,
 $new$set delivery_binding=(delivery_binding-'destination')#-'{message_template,purchaser_first_name}'
   where order_id=new.id and (delivery_binding?'destination' or delivery_binding->'message_template'?'purchaser_first_name');$new$);
