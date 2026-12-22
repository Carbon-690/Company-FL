-- Legacy percentage codes keep their dates, scope, total limit and one use per account.
-- Null limits are explicitly unlimited. A code never changes identity or loses its history.
alter table foreverlink_private.coupons
  alter column discount_bps drop not null,
  alter column redemption_limit drop not null,
  add column discount_kind text not null default 'percent',
  add column value_minor integer,
  add column minimum_minor integer not null default 0 check (minimum_minor >= 0),
  add column cap_minor integer check (cap_minor is null or (cap_minor > 0 and discount_kind='percent')),
  add column account_limit integer default 1 check (account_limit > 0),
  add column product_ids text[] not null default '{}',
  add column categories text[] not null default '{}',
  add column audience text not null default 'everyone' check (audience in ('everyone','first','returning','selected')),
  add column customer_emails text[] not null default '{}',
  add column starts_at timestamptz,
  add column ends_at timestamptz,
  add column campaign text not null default '' check (length(campaign)<=100),
  add column notes text not null default '' check (length(notes)<=500),
  add column archived boolean not null default false,
  add column revision integer not null default 1,
  add constraint coupon_dates check (starts_at < ends_at),
  add constraint coupon_archive check (not archived or not active),
  add constraint coupon_audience check ((audience='selected')=(cardinality(customer_emails)>0)),
  add constraint coupon_scope check (num_nonnulls(product_id, nullif(cardinality(product_ids),0), nullif(cardinality(categories),0))<=1),
  add constraint coupon_kind check (
    (discount_kind='percent' and discount_bps is not null and value_minor is null)
    or (discount_kind in ('amount','price') and value_minor is not null and value_minor>0 and discount_bps is null)
  );

-- Save the original public breakdown even when an admin later changes the offer.
alter table foreverlink_private.coupon_attempts add column quote_snapshot jsonb;
update foreverlink_private.coupon_attempts a set quote_snapshot =
  foreverlink_private.coupon_breakdown(c,a.original_amount_minor,a.amount_minor)
from foreverlink_private.coupons c where c.id=a.coupon_id;
alter table foreverlink_private.coupon_attempts alter column quote_snapshot set not null;

-- The coupon row lock in coupons.start serializes reservations and rule changes.
drop index foreverlink_private.fl_coupon_one_use_per_purchaser;
create index fl_coupon_uses on foreverlink_private.coupon_attempts(coupon_id,provider_mode,purchaser_id)
  where status in ('reserved','redeemed');

create or replace function foreverlink_private.coupon_breakdown(c foreverlink_private.coupons,base bigint,total bigint)
returns jsonb language sql stable set search_path='' as $$
  select jsonb_build_object('code',c.code,
    'discount_bps',coalesce(c.discount_bps,greatest(1,(base-total)*10000/base)),
    'original_amount_minor',base,'discount_minor',base-total,'amount_minor',total,'currency','INR');
$$;

create function foreverlink_private.coupon_matches(c foreverlink_private.coupons,p foreverlink_private.products)
returns boolean language sql immutable set search_path='' as $$
  select (c.product_id is null or c.product_id=p.id)
    and (cardinality(c.product_ids)=0 or p.id=any(c.product_ids))
    and (cardinality(c.categories)=0 or c.categories && p.categories);
$$;

-- Integer arithmetic in paise. A fixed discount must never silently make a gift free.
create function foreverlink_private.coupon_total(c foreverlink_private.coupons,base bigint)
returns bigint language sql immutable set search_path='' as $$
  select case c.discount_kind
    when 'amount' then base-c.value_minor
    when 'price' then c.value_minor
    else base-least(base*c.discount_bps/10000,c.cap_minor) end;
$$;

create function foreverlink_private.coupon_valid_total(c foreverlink_private.coupons,base bigint,total bigint)
returns boolean language sql immutable set search_path='' as $$
  select total < base and (total >= 100 or (total=0 and c.discount_kind='percent' and c.discount_bps=10000));
$$;

-- Shared admission for guest previews, signed-in quotes and the locked checkout.
-- Public callers receive only a generic denial or a price, never the targeting rules.
create function foreverlink_private.coupon_denial(c foreverlink_private.coupons,product foreverlink_private.products,
  base bigint, actor uuid, mode text)
returns text language plpgsql volatile set search_path='' as $$
declare
  prior boolean;
  uses bigint;
  personal bigint;
  total bigint;
  at_time timestamptz:=clock_timestamp();
begin
  if c.id is null or not c.active or c.archived or c.starts_at>at_time or c.ends_at<=at_time
    or not foreverlink_private.coupon_matches(c,product) or base<c.minimum_minor then
    return 'This coupon is unavailable for this gift.';
  end if;
  total:=foreverlink_private.coupon_total(c,base);
  if not foreverlink_private.coupon_valid_total(c,base,total) or (total=0 and mode<>'live') then
    return 'This offer cannot be applied at the current price.';
  end if;
  if actor is not null then
    if c.audience='selected' and not exists (
      select 1 from auth.users u where u.id=actor and u.email_confirmed_at is not null and lower(u.email)=any(c.customer_emails)
    ) then return 'This coupon is unavailable for your account.'; end if;
    if c.audience in ('first','returning') then
      select exists(select 1 from foreverlink_private.orders o
        where o.purchaser_id=actor and o.source='standard' and o.kind='paid' and o.payment_mode=mode
          and (o.paid_at is not null or o.coupon_confirmed_at is not null)) into prior;
      if c.audience='returning' and not prior then return 'This offer is for returning buyers.'; end if;
      if c.audience='first' then
        if prior then return 'This offer is for a first purchase only.'; end if;
        if exists(select 1 from foreverlink_private.coupon_attempts a
          where a.purchaser_id=actor and a.provider_mode=mode and a.status='reserved') then
          return 'Finish your existing discounted checkout first.';
        end if;
      end if;
    end if;
  end if;
  select count(*),count(*) filter(where a.purchaser_id=actor) into uses,personal
    from foreverlink_private.coupon_attempts a where a.coupon_id=c.id and a.provider_mode=mode
      and a.status in ('reserved','redeemed');
  if actor is not null and personal>=c.account_limit then
    return 'Your account has reached the usage limit for this coupon.';
  end if;
  if uses>=c.redemption_limit then return 'depleted'; end if;
  return null;
end $$;

create function foreverlink_private.manage_coupon(action text,actor uuid,payload jsonb)
returns jsonb language plpgsql set search_path='' as $$
declare
  c foreverlink_private.coupons%rowtype;
  code_input text:=upper(btrim(payload->>'code'));
  creating boolean:=action='admin.coupons.create';
  matched integer;
  invalid integer;
begin
  -- Called only after the verified admin check in fl_coupon.
  if not creating then
    select * into c from foreverlink_private.coupons where id=(payload->>'coupon_id')::uuid for update;
    if not found then raise exception 'Coupon not found.'; end if;
    if action='admin.coupons.update' and (c.revision is distinct from (payload->>'revision')::int
        or c.code is distinct from code_input or c.archived) then
      raise exception 'This coupon changed. Refresh the list and reopen the editor.';
    end if;
  end if;
  if action='admin.coupons.set_active' then
    if c.archived or jsonb_typeof(payload->'active') is distinct from 'boolean' then
      raise exception 'Restore this coupon before changing its status.';
    end if;
    c.active:=(payload->>'active')::boolean;
  elsif action='admin.coupons.archive' then
    if jsonb_typeof(payload->'archived') is distinct from 'boolean' then raise exception 'Choose an archive status.'; end if;
    c.archived:=(payload->>'archived')::boolean;
    c.active:=false;
  elsif creating or action='admin.coupons.update' then
    if coalesce(code_input,'') !~ '^[A-Z0-9][A-Z0-9_-]{0,39}$' or not payload?'redemption_limit' then
      raise exception 'Enter a valid code and redemption limit.';
    end if;
    c.code:=code_input;
    c.campaign:=coalesce(payload->>'campaign','');
    c.notes:=coalesce(payload->>'notes','');
    c.discount_kind:=coalesce(payload->>'discount_kind','percent');
    c.discount_bps:=(payload->>'discount_bps')::integer;
    c.value_minor:=(payload->>'value_minor')::integer;
    c.cap_minor:=(payload->>'cap_minor')::integer;
    c.minimum_minor:=coalesce((payload->>'minimum_minor')::integer,0);
    c.product_id:=payload->>'product_id';
    c.product_ids:=array(select jsonb_array_elements_text(payload->'product_ids'));
    c.categories:=array(select jsonb_array_elements_text(payload->'categories'));
    c.customer_emails:=array(select distinct lower(trim(value)) from jsonb_array_elements_text(payload->'customer_emails'));
    c.audience:=coalesce(payload->>'audience','everyone');
    c.redemption_limit:=(payload->>'redemption_limit')::integer;
    c.account_limit:=case when payload?'account_limit' then (payload->>'account_limit')::integer else 1 end;
    if c.audience='first' then c.account_limit:=1; end if;
    c.starts_at:=(payload->>'starts_at')::timestamptz;
    c.ends_at:=(payload->>'ends_at')::timestamptz;
    if c.ends_at<=clock_timestamp() or c.ends_at<=c.starts_at then
      raise exception 'Choose an end time after the start and in the future.';
    end if;
    if c.redemption_limit<1 or c.account_limit<1 or c.minimum_minor<0 or c.cap_minor<1
      or c.discount_bps not between 1 and 10000 or c.value_minor<1
      or (c.audience='selected')<>(cardinality(c.customer_emails)>0)
      or exists(select from unnest(c.customer_emails) email where email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$') then
      raise exception 'Check the discount, limits and customer selection.';
    end if;
    if not creating and exists (
      select from foreverlink_private.coupon_attempts a where a.coupon_id=c.id and a.status in ('reserved','redeemed')
      group by a.provider_mode having count(*)>c.redemption_limit
    ) then raise exception 'The limit must cover all completed and pending uses.'; end if;
    if exists(select from unnest(c.product_ids) gift where not exists (
      select from foreverlink_private.products p where p.id=gift and foreverlink_private.coupon_product(p)))
      or exists(select from unnest(c.categories) category where not exists (
      select from foreverlink_private.products p where category=any(p.categories) and foreverlink_private.coupon_product(p))) then
      raise exception 'Choose published paid gifts or their categories.';
    end if;
    select count(*),count(*) filter(where not foreverlink_private.coupon_valid_total(c,p.price_minor,
      foreverlink_private.coupon_total(c,p.price_minor))) into matched,invalid
    from foreverlink_private.products p where foreverlink_private.coupon_product(p)
      and foreverlink_private.coupon_matches(c,p) and p.price_minor>=c.minimum_minor;
    if matched=0 then raise exception 'No eligible gifts match these rules.'; end if;
    if invalid>0 then raise exception 'Adjust the offer or minimum price. Each gift must be discounted and cost at least ₹1 unless fully covered.'; end if;
  else
    raise exception 'Unknown coupon action.';
  end if;

  if creating then
    insert into foreverlink_private.coupons(code,product_id,product_ids,categories,discount_kind,discount_bps,value_minor,
      minimum_minor,cap_minor,redemption_limit,account_limit,audience,customer_emails,starts_at,ends_at,campaign,notes)
    values(c.code,c.product_id,c.product_ids,c.categories,c.discount_kind,c.discount_bps,c.value_minor,
      c.minimum_minor,c.cap_minor,c.redemption_limit,c.account_limit,c.audience,c.customer_emails,c.starts_at,c.ends_at,c.campaign,c.notes)
    on conflict(code) do nothing returning * into c;
    if c.id is null then raise exception 'This coupon code already exists.'; end if;
  else
    update foreverlink_private.coupons set product_id=c.product_id,product_ids=c.product_ids,categories=c.categories,
      discount_kind=c.discount_kind,discount_bps=c.discount_bps,value_minor=c.value_minor,minimum_minor=c.minimum_minor,
      cap_minor=c.cap_minor,redemption_limit=c.redemption_limit,account_limit=c.account_limit,audience=c.audience,
      customer_emails=c.customer_emails,starts_at=c.starts_at,ends_at=c.ends_at,campaign=c.campaign,notes=c.notes,
      active=c.active,archived=c.archived,revision=c.revision+1 where id=c.id returning * into c;
  end if;
  insert into foreverlink_private.admin_activity(actor_id,action,target_id,details)
  values(actor,action,c.id::text,jsonb_build_object('code',c.code,'active',c.active,'revision',c.revision));
  return jsonb_build_object('coupon_id',c.id);
exception when check_violation or not_null_violation or data_exception then
  raise exception 'Check the discount, limits, dates and eligibility rules.';
end $$;

revoke all on function
  foreverlink_private.coupon_matches(foreverlink_private.coupons,foreverlink_private.products),
  foreverlink_private.coupon_total(foreverlink_private.coupons,bigint),
  foreverlink_private.coupon_valid_total(foreverlink_private.coupons,bigint,bigint),
  foreverlink_private.coupon_denial(foreverlink_private.coupons,foreverlink_private.products,bigint,uuid,text),
  foreverlink_private.manage_coupon(text,uuid,jsonb)
from public,anon,authenticated,service_role;

-- Keep the installed service-only functions, including provider reconciliation,
-- release guards, admin authorization and guest rate limiting. Fail on drift.
do $migration$
declare
  definition text;
  first_pos integer;
  last_pos integer;
  patch record;
  end_admission constant text:=$marker$if v_total=0 and v_mode<>'live' then
     raise exception using errcode='P0001',message='A 100% coupon cannot confirm a gift in test mode.';
   end if;$marker$;
begin
  definition:=pg_get_functiondef('public.fl_coupon(text,uuid,jsonb)'::regprocedure);
  for patch in select * from (values
    ($old$'admin.coupons.create','admin.coupons.set_active'$old$,
     $new$'admin.coupons.create','admin.coupons.set_active','admin.coupons.update','admin.coupons.archive'$new$),
    ($old$select c.id,c.code,c.product_id,p.title as product_title,c.discount_bps,c.redemption_limit,c.active,$old$,
     $new$select c.id,c.code,c.product_id,p.title as product_title,c.product_ids,c.categories,c.discount_bps,
           c.discount_kind,c.value_minor,c.minimum_minor,c.cap_minor,c.redemption_limit,c.account_limit,
           c.audience,c.customer_emails,c.active,c.archived,c.revision,c.created_at,c.starts_at,c.ends_at,c.campaign,c.notes,
           exists(select 1 from foreverlink_private.products gift
             where foreverlink_private.coupon_product(gift) and foreverlink_private.coupon_matches(c,gift)
               and gift.price_minor>=c.minimum_minor
               and foreverlink_private.coupon_valid_total(c,gift.price_minor,
                 foreverlink_private.coupon_total(c,gift.price_minor))) as has_eligible_gift,$new$),
    ($old$'coupons',coalesce(($old$, $new$'mode',coalesce(v_mode,'live'),'coupons',coalesce(($new$),
    ($old$select * into c from foreverlink_private.coupons where code=v_code for update;$old$,
     $new$-- Serialize different first-purchase codes for the same verified account.
     perform pg_advisory_xact_lock(hashtextextended('coupon:'||p_actor::text,0));
     select * into c from foreverlink_private.coupons where code=v_code for update;$new$),
    ($old$provider_mode,status,setup_state,redeemed_at)$old$,
     $new$provider_mode,status,setup_state,redeemed_at,quote_snapshot)$new$),
    ($old$'live','redeemed','closed',v_now)$old$,
     $new$'live','redeemed','closed',v_now,foreverlink_private.coupon_breakdown(c,v_base,0))$new$),
    ($old$setup_claim,expires_at,next_check_at)$old$, $new$setup_claim,expires_at,next_check_at,quote_snapshot)$new$),
    ($old$v_now+interval '90 seconds') returning * into a;$old$,
     $new$v_now+interval '90 seconds',foreverlink_private.coupon_breakdown(c,v_base,v_total)) returning * into a;$new$)
  ) as changes(original,replacement) loop
    if length(definition)-length(replace(definition,patch.original,''))<>length(patch.original) then
      raise exception 'Unexpected coupon function at %',patch.original;
    end if;
    definition:=replace(definition,patch.original,patch.replacement);
  end loop;
  first_pos:=strpos(definition,$marker$elsif p_action='admin.coupons.create' then$marker$);
  last_pos:=strpos(definition,$marker$if p_action in ('coupons.quote','coupons.start','coupons.status') then$marker$);
  if first_pos=0 or last_pos<=first_pos then raise exception 'Unexpected coupon admin branch'; end if;
  definition:=left(definition,first_pos-1)||$body$end if;
   return foreverlink_private.manage_coupon(p_action,p_actor,p_payload);
 end if;

 $body$||substr(definition,last_pos);
  first_pos:=strpos(definition,'if c.id is null or not c.active or');
  last_pos:=strpos(definition,end_admission);
  if first_pos=0 or last_pos<=first_pos then raise exception 'Unexpected coupon admission branch'; end if;
  definition:=left(definition,first_pos-1)||$body$v_state:=foreverlink_private.coupon_denial(c,product,v_base,p_actor,v_mode);
   if v_state='depleted' then raise exception 'No uses are currently available for this coupon.'; end if;
   if v_state is not null then raise exception using errcode='P0001',message=v_state; end if;
   v_total:=foreverlink_private.coupon_total(c,v_base);$body$||substr(definition,last_pos+length(end_admission));
  execute definition;

  definition:=pg_get_functiondef('foreverlink_private.coupon_checkout_state(foreverlink_private.coupon_attempts)'::regprocedure);
  if strpos(definition,'foreverlink_private.coupon_breakdown(c,a.original_amount_minor,a.amount_minor)')=0 then
    raise exception 'Unexpected coupon checkout projection';
  end if;
  execute replace(definition,'foreverlink_private.coupon_breakdown(c,a.original_amount_minor,a.amount_minor)','a.quote_snapshot');

  definition:=pg_get_functiondef('public.fl_coupon_preview(text,uuid,jsonb)'::regprocedure);
  first_pos:=strpos(definition,'if coupon.id is null or not coupon.active or');
  last_pos:=strpos(definition,$marker$return jsonb_build_object('state','preview'$marker$);
  if first_pos=0 or last_pos<=first_pos then raise exception 'Unexpected coupon preview branch'; end if;
  definition:=left(definition,first_pos-1)||$body$declare denial text;
 begin
   denial:=foreverlink_private.coupon_denial(coupon,product,product.price_minor,null,mode);
   if denial='depleted' then return '{"state":"depleted"}'::jsonb; end if;
   if denial is not null then return '{"state":"unavailable"}'::jsonb; end if;
 end;
 total:=foreverlink_private.coupon_total(coupon,product.price_minor);
 $body$||substr(definition,last_pos);
  execute definition;
end $migration$;
