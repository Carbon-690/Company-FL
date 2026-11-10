-- Keep a pending authorization bound to its attempt; failed retries from another
-- attempt must not reopen checkout while money is awaiting confirmation.
-- A status poll is fresh API evidence even if that fact was observed before.
do $repair$
declare d text; old text; replacement text;
begin
 d:=pg_get_functiondef('public.fl_payment(text,uuid,jsonb)'::regprocedure);
 old:='return jsonb_build_object(''payment'',foreverlink_private.payment_projection(p));
  end if;
  if p.status=''captured'' and v_status=''captured''';
 replacement:='if event_id not like ''status:%'' then return jsonb_build_object(''payment'',foreverlink_private.payment_projection(p)); end if;
  end if;
  if p.status=''captured'' and v_status=''captured''';
 if position(old in d)=0 then raise exception 'Unexpected payment event deduplication branch.'; end if;
 d:=replace(d,old,replacement);
 old:='if p.status<>''captured'' then
   update foreverlink_private.payments';
 replacement:='if v_status=''failed'' and p.status=''authorized'' and p.provider_payment_id is not null and p.provider_payment_id is distinct from payment_ref then
   return jsonb_build_object(''payment'',foreverlink_private.payment_projection(p));
  end if;
  if p.status<>''captured'' then
   update foreverlink_private.payments';
 if position(old in d)=0 then raise exception 'Unexpected uncaptured payment transition.'; end if;
 d:=replace(d,old,replacement);
 old:='provider_payment_id=case when v_status=''captured'' then payment_ref else null end';
 if position(old in d)=0 then raise exception 'Unexpected pending attempt identity.'; end if;
 d:=replace(d,old,'provider_payment_id=case when v_status in (''captured'',''authorized'') then payment_ref else provider_payment_id end');
 execute d;
end $repair$;
