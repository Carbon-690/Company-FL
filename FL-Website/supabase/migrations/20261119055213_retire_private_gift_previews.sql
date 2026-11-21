-- Retire preview issuance and every read through a legacy preview session.
-- Existing preview rows are ignored and age out through normal session cleanup.
do $migration$
declare
  definition text := pg_get_functiondef('public.fl_gift(text,uuid,jsonb)'::regprocedure);
  fragment record;
begin
  for fragment in
    select * from (values
      ('owner actions',
       $old$'gifts.prepare','gifts.preview','gifts.link','gifts.prepare_internal'$old$,
       $new$'gifts.prepare','gifts.link','gifts.prepare_internal'$new$),
      ('guest access',
       $old$(p_action<>'gifts.preview' and foreverlink_private.guest_order_access(o,p_payload->>'_guest_hash'))$old$,
       $new$foreverlink_private.guest_order_access(o,p_payload->>'_guest_hash')$new$),
      ('preview issuance',
       $old$   if o.released_at is not null and o.expires_at<=v_now then raise exception using errcode='P0001',message='This gift has expired.'; end if;
   session_hash:=p_payload->>'_session_hash';
   if coalesce(session_hash,'') !~ '^[a-f0-9]{64}$' then raise exception using errcode='P0001',message='A secure recipient session is required.'; end if;
   delete from foreverlink_private.gift_sessions where expires_at<=v_now;
   if (select count(*) from foreverlink_private.gift_sessions where artifact_id=a.id)>=200 then raise exception using errcode='P0001',message='Too many active gift sessions; try again later.'; end if;
   deadline:=least(v_now+interval '15 minutes',coalesce(o.expires_at,v_now+interval '15 minutes'));
   insert into foreverlink_private.gift_sessions(session_hash,artifact_id,access_epoch,preview,preview_owner_id,created_at,expires_at) values(session_hash,a.id,a.access_epoch,true,p_actor,v_now,deadline);
   return jsonb_build_object('url',r.base_url,'expires_at',deadline,'preview',true,'template_key',o.template_key,'template_version',o.template_version);
$old$, ''),
      ('recipient session lookup',
       $old$from foreverlink_private.gift_sessions where session_hash=p_payload->>'_session_hash';$old$,
       $new$from foreverlink_private.gift_sessions where session_hash=p_payload->>'_session_hash' and not preview;$new$),
      ('recipient visibility',
       $old$(s.preview and (o.current_owner_id is distinct from s.preview_owner_id or (o.released_at is not null and o.expires_at<=v_now))) or (not s.preview and not foreverlink_private.gift_viewable(o))$old$,
       $new$not foreverlink_private.gift_viewable(o)$new$),
      ('published renderer response',
       $old$'preview',s.preview$old$,
       $new$'preview',false$new$)
    ) as replacements(label, old_text, new_text)
  loop
    if (length(definition) - length(replace(definition, fragment.old_text, ''))) / length(fragment.old_text) <> 1 then
      raise exception 'Unexpected gift function fragment: %', fragment.label;
    end if;
    definition := replace(definition, fragment.old_text, fragment.new_text);
  end loop;
  execute definition;
end $migration$;

update foreverlink_private.products
set demo_url='https://hold-me-close.foreverlink.online/v2/'
where id='xxx3' and template_key='hold-me-close' and template_version=2;
