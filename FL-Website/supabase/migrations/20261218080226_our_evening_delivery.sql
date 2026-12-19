-- Extend the existing paid, standard order check only at first preparation.
-- Admin assigns the product ID, so resolve the unique canonical listing and
-- compare it with the order's frozen ID, template and version. Retries keep
-- the original message binding, even after a catalogue change.
do $migration$
declare
 target regprocedure := 'public.fl_production_before_delivery_controls(text,uuid,jsonb)'::regprocedure;
 definition text := pg_get_functiondef(target);
 original text := 'where cards.product_id=o.product_id and cards.template_key=o.template_key;';
 patch record;
begin
 if (length(definition)-length(replace(definition,original,'')))/length(original) <> 1 then
  raise exception 'Expected a single paid gift card selector in %',target;
 end if;
 execute replace(definition,original,original||$new$
       if v_qr_template is null and o.template_key='our-evening' and o.template_version=2
          and exists(select 1 from foreverlink_private.products p where p.id=o.product_id
            and p.slug='our-evening' and p.template_key=o.template_key and p.template_version=o.template_version)
       then v_qr_template:='evening'; end if;$new$);

 -- Keep the link out of task reviews. The download goes through the same
 -- Admin, job, contact, release, expiry and ready-state checks as opening a draft.
 target:='foreverlink_private.admin_whatsapp_task(uuid,jsonb)'::regprocedure;
 definition:=pg_get_functiondef(target);
 for patch in select * from (values
  ($old$not in ('review','open')$old$, $new$not in ('review','open','qr')$new$),
  ($old$'has_qr_card',j.delivery_binding#>>'{message_template,qr_template}' is not null,$old$,
   $new$'has_qr_card',j.delivery_binding#>>'{message_template,qr_template}' is not null,
  'can_download_qr',task_status='ready' and j.delivery_binding#>>'{message_template,qr_template}'='evening',$new$),
  ($old$return task||jsonb_build_object('gift_url',gift_url);$old$,
   $new$if p_payload->>'intent'='qr' then
  if j.delivery_binding#>>'{message_template,qr_template}' is distinct from 'evening' then
   raise exception using errcode='P0001',message='This task has no downloadable QR card.';
  end if;
  return jsonb_build_object('status',task_status,'qr_template','evening','gift_url',gift_url);
 end if;
 return task||jsonb_build_object('gift_url',gift_url);$new$)
 ) as changes(before,after) loop
  original:=patch.before;
  if (length(definition)-length(replace(definition,original,'')))/length(original) <> 1 then
   raise exception 'Expected a single WhatsApp task patch target in %',target;
  end if;
  definition:=replace(definition,original,patch.after);
 end loop;
 execute definition;
end $migration$;

