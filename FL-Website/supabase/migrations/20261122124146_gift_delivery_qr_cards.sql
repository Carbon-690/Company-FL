-- Keep the QR selection in the same immutable message binding as the template.
-- An older worker (or a job already prepared before rollout) keeps its link-only
-- payload for the same provider idempotency key.
do $patch$
declare
 target constant regprocedure:='public.fl_production_before_delivery_controls(text,uuid,jsonb)'::regprocedure;
 definition text:=pg_get_functiondef(target);
 old_text text;
 patch record;
begin
 for patch in select * from (values
  ($old$v_template jsonb;$old$, $new$v_template jsonb; v_qr_template text;$new$),
  ($old$v_template:=coalesce(j.delivery_binding->'message_template',p_payload->'_message_template');$old$,
   $new$v_template:=coalesce(j.delivery_binding->'message_template',p_payload->'_message_template');
     -- Only the existing database binding can supply a card on a retry.
     v_qr_template:=j.delivery_binding->'message_template'->>'qr_template';
     if v_qr_template is not null then
      if p_payload->'_gift_qr_v1' is distinct from 'true'::jsonb then
       raise exception using errcode='P0001',message='This delivery needs a QR-capable worker.';
      end if;
      v_template:=v_template-'qr_template';
     end if;$new$),
  ($old$if not (j.delivery_binding?'message_template') then update foreverlink_private.jobs set delivery_binding=delivery_binding||jsonb_build_object('message_template',v_template) where id=j.id; end if;$old$,
   $new$if not (j.delivery_binding?'message_template') then
      -- gift_viewable above already requires a matching live capture for a
      -- paid order. Free admission bypasses that test and must stay link-only.
      if p_payload->'_gift_qr_v1'='true'::jsonb and o.kind='paid' and o.source='standard'
        and (v_channel='email' or j.delivery_binding->>'delivery_mode'='manual_whatsapp') then
       select card into v_qr_template from (values
        ('gift_constellation_love','night-sky-love','cosmic'),
        ('xxx2','melody-secret','vinyl'),
        ('xxx1','valentine-edition','valentine')
       ) as cards(product_id,template_key,card)
       where cards.product_id=o.product_id and cards.template_key=o.template_key;
      end if;
      if v_qr_template is not null then v_template:=v_template||jsonb_build_object('qr_template',v_qr_template); end if;
      update foreverlink_private.jobs set delivery_binding=delivery_binding||jsonb_build_object('message_template',v_template) where id=j.id;
     elsif v_qr_template is not null then
      if o.kind<>'paid' or o.source<>'standard' then
       raise exception using errcode='P0001',message='This delivery no longer matches the paid gift binding.';
      end if;
      v_template:=j.delivery_binding->'message_template';
     end if;$new$)
 ) as replacements(before,after) loop
  old_text:=patch.before;
  if (length(definition)-length(replace(definition,old_text,'')))/length(old_text)<>1 then
   raise exception 'Unexpected gift QR preparation patch target: %',target;
  end if;
  definition:=replace(definition,old_text,patch.after);
 end loop;
 execute definition;
end $patch$;
