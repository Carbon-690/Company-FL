create function foreverlink_private.enforce_hold_letter_character_limit() returns trigger
language plpgsql set search_path='' as $$
begin
  -- Preserve letters saved before the limit when the letter itself hasn't changed.
  if tg_op = 'UPDATE' then
    if new.data->'message' is not distinct from old.data->'message' then
      return new;
    end if;
  end if;

  if exists (
    select 1 from foreverlink_private.orders
    where id = new.order_id and template_key = 'hold-me-close' and template_version = 2
  ) then
    raise exception using errcode='P0001', message='Your letter must contain at most 3,000 characters.';
  end if;
  return new;
end $$;

revoke all on function foreverlink_private.enforce_hold_letter_character_limit() from public, anon, authenticated, service_role;

create trigger hold_letter_character_limit
before insert or update of data on foreverlink_private.personalizations
for each row
when (char_length(new.data->>'message') > 3000)
execute function foreverlink_private.enforce_hold_letter_character_limit();
