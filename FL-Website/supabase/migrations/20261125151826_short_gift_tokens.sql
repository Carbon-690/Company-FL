-- Publish the compatible API and all renderers before enabling new issuance.
alter table foreverlink_private.settings add column short_gift_tokens_enabled boolean not null default false;

-- Keep each reservation after gift cleanup so an old message can never reach a new gift.
create table foreverlink_private.issued_short_gift_token_hashes (
  share_token_hash text primary key check (share_token_hash ~ '^[a-f0-9]{64}$')
);
alter table foreverlink_private.issued_short_gift_token_hashes enable row level security;
revoke all on foreverlink_private.issued_short_gift_token_hashes from public,anon,authenticated,service_role;

do $$
begin
  perform vault.create_secret(encode(extensions.gen_random_bytes(32),'hex'),
    'foreverlink_short_gift_token_hash_key','Key for private short gift-token lookups. Retain for the lifetime of issued links.');
end $$;

create function foreverlink_private.gift_share_hash(p_token text) returns text
language plpgsql stable strict set search_path='' as $$
declare hash_key text;
begin
  if p_token collate "C" ~ '^[a-f0-9]{64}$' then
    return encode(extensions.digest(p_token,'sha256'),'hex');
  end if;
  if p_token collate "C" !~ '^[A-Za-z0-9]{6}$' or length(translate(p_token,'0123456789',''))<>4 then
    return null;
  end if;
  select decrypted_secret into strict hash_key from vault.decrypted_secrets
  where name='foreverlink_short_gift_token_hash_key';
  return encode(extensions.hmac(p_token,hash_key,'sha256'),'hex');
end $$;

create function foreverlink_private.issue_gift_share_token() returns text
language plpgsql volatile set search_path='' as $$
declare
  alphabet constant text:='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  token text; token_hash text; random_bytes bytea; octet integer;
begin
  if not exists(select 1 from foreverlink_private.settings where singleton and short_gift_tokens_enabled) then
    return encode(extensions.gen_random_bytes(32),'hex');
  end if;

  for attempt in 1..128 loop
    token:='';
    random_bytes:=extensions.gen_random_bytes(12);
    for i in 0..11 loop
      octet:=get_byte(random_bytes,i);
      -- 248 is divisible by 62, giving each character the same probability.
      if octet<248 then
        token:=token||substr(alphabet,1+octet%62,1);
        exit when length(token)=6;
      end if;
    end loop;
    token_hash:=foreverlink_private.gift_share_hash(token);
    if token_hash is null then continue; end if;

    insert into foreverlink_private.issued_short_gift_token_hashes(share_token_hash)
    values(token_hash) on conflict do nothing;
    if found then return token; end if;
  end loop;
  raise exception using errcode='P0001',message='A gift link could not be issued. Please try again.';
end $$;

-- Reserve a lookup before testing the token. A successful inspection refunds it
-- in the same transaction, allowing normal recipients to avoid spending the guess budget.
create function foreverlink_private.reserve_short_gift_lookup(p_client_hash text) returns boolean
language plpgsql set search_path='' as $$
declare hits integer; v_now timestamptz:=clock_timestamp();
begin
  if not foreverlink_private.consume_gift_attempt('short:recipient-open:client:'||p_client_hash,6) then return false; end if;

  insert into foreverlink_private.gift_attempts(subject,window_started_at,attempts)
  values('short:recipient-open:global',v_now,1)
  on conflict(subject) do update set
    window_started_at=case when gift_attempts.window_started_at<=v_now-interval '1 day' then v_now else gift_attempts.window_started_at end,
    attempts=case when gift_attempts.window_started_at<=v_now-interval '1 day' then 1 else least(gift_attempts.attempts+1,1000000) end
  returning attempts into hits;
  return hits<=100;
end $$;

create function foreverlink_private.refund_short_gift_lookup(p_client_hash text) returns void
language sql set search_path='' as $$
  delete from foreverlink_private.gift_attempts
  where subject in ('short:recipient-open:global','short:recipient-open:client:'||p_client_hash) and attempts=1;
  update foreverlink_private.gift_attempts set attempts=attempts-1
  where subject in ('short:recipient-open:global','short:recipient-open:client:'||p_client_hash) and attempts>1;
$$;

revoke all on function foreverlink_private.gift_share_hash(text),foreverlink_private.issue_gift_share_token(),
  foreverlink_private.reserve_short_gift_lookup(text),foreverlink_private.refund_short_gift_lookup(text)
from public,anon,authenticated,service_role;

create function pg_temp.fl_patch_short_gift_tokens(target regprocedure, old_text text, new_text text)
returns void language plpgsql as $$
declare definition text:=pg_get_functiondef(target);
begin
  if (length(definition)-length(replace(definition,old_text,'')))/length(old_text)<>1 then
    raise exception 'Unexpected gift-token patch target: %',target;
  end if;
  execute replace(definition,old_text,new_text);
end $$;

select pg_temp.fl_patch_short_gift_tokens('public.fl_gift(text,uuid,jsonb)',
  $old$raw_token:=encode(extensions.gen_random_bytes(32),'hex');$old$,
  $new$raw_token:=foreverlink_private.issue_gift_share_token();$new$);

-- Preparation and owner link recovery use the same digest as delivery and open.
do $$
declare target constant regprocedure:='public.fl_gift(text,uuid,jsonb)'::regprocedure;
  old_hash constant text:=$old$encode(extensions.digest(raw_token,'sha256'),'hex')$old$;
  definition text:=pg_get_functiondef(target);
begin
  if (length(definition)-length(replace(definition,old_hash,'')))/length(old_hash)<>2 then
    raise exception 'Unexpected gift issuance and owner link digest sites';
  end if;
  execute replace(definition,old_hash,'foreverlink_private.gift_share_hash(raw_token)');
end $$;

select pg_temp.fl_patch_short_gift_tokens('public.fl_gift(text,uuid,jsonb)',
  $old$if p_action='recipient.inspect' then$old$,
  $new$if p_action in ('recipient.inspect','recipient.open') and p_payload ? '_short_token' then
   raw_token:=p_payload->>'_short_token';
   if jsonb_typeof(p_payload->'_short_token') is distinct from 'string' or length(raw_token)<>6 or p_payload ? '_share_hash' then
    return jsonb_build_object('denied',true,'reason','unavailable');
   end if;
   p_payload:=p_payload||jsonb_build_object('_share_hash',foreverlink_private.gift_share_hash(raw_token));
   if p_payload->>'_share_hash' is null then return jsonb_build_object('denied',true,'reason','unavailable'); end if;
   if p_action='recipient.inspect' then
    if coalesce(p_payload->>'_client_hash','') !~ '^[a-f0-9]{64}$' then return jsonb_build_object('denied',true,'reason','unavailable'); end if;
    if not foreverlink_private.reserve_short_gift_lookup(p_payload->>'_client_hash') then
     return jsonb_build_object('denied',true,'reason','rate_limited');
    end if;
   end if;
 end if;
 if p_action='recipient.inspect' then$new$);

select pg_temp.fl_patch_short_gift_tokens('public.fl_gift(text,uuid,jsonb)',
  $old$return jsonb_build_object('pin_hash',p.pin_hash,'epoch',a.access_epoch);$old$,
  $new$if p_payload ? '_short_token' then perform foreverlink_private.refund_short_gift_lookup(p_payload->>'_client_hash'); end if;
   return jsonb_build_object('pin_hash',p.pin_hash,'epoch',a.access_epoch);$new$);

select pg_temp.fl_patch_short_gift_tokens('public.fl_production_before_delivery_controls(text,uuid,jsonb)',
  $old$encode(extensions.digest(v_token,'sha256'),'hex')$old$,
  $new$foreverlink_private.gift_share_hash(v_token)$new$);

select pg_temp.fl_patch_short_gift_tokens('foreverlink_private.admin_whatsapp_task(uuid,jsonb)',
  $old$encode(extensions.digest(v.decrypted_secret,'sha256'),'hex')$old$,
  $new$foreverlink_private.gift_share_hash(v.decrypted_secret)$new$);
