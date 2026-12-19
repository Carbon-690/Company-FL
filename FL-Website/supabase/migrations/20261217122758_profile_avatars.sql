-- One permanent choice per account, including accounts created before this migration.
-- The existing owner-only, verified-account policies also guard the new column.
alter table public.profiles
  add column avatar_id smallint not null default (1 + floor(random() * 30))::smallint
  constraint profiles_avatar_id_range check (avatar_id between 1 and 30);
grant update (avatar_id) on public.profiles to authenticated;
comment on column public.profiles.avatar_id is
  'Public illustration number, 1 through 30. Never an upload, URL or account identifier.';

-- The public feeds and the owner's and moderator's views all read today's choice.
-- Imported reviews and deleted accounts have no profile. Give the review a stable
-- illustration without trying to link its byline to a current customer.
create or replace function foreverlink_private.review_projection(r foreverlink_private.reviews)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object(
    'id', r.id, 'product_id', r.product_id, 'product_title', coalesce(p.title, 'Custom order'),
    'attribution', coalesce(pr.username, 'Forever Link customer'),
    'avatar_id', coalesce(pr.avatar_id, 1 + get_byte(uuid_send(r.id), 15) % 30),
    'rating', r.rating, 'body', r.body, 'created_at', r.created_at, 'is_featured', r.is_featured
  )
  from (select 1) x
  left join foreverlink_private.products p on p.id = r.product_id
  left join public.profiles pr on pr.id = r.profile_id
$$;

-- fl_reviews serializes the rows returned here. Changing the table return type
-- requires replacing the private function, with the same restricted grants.
drop function foreverlink_private.public_reviews(uuid);
create function foreverlink_private.public_reviews(p_viewer uuid default null)
returns table (
  id uuid, product_id text, product_title text, attribution text, rating integer,
  body text, created_at timestamptz, is_featured boolean, verified_purchase boolean,
  helpful_count bigint, viewer_has_voted boolean, avatar_id integer
)
language sql stable security invoker set search_path = '' as $$
  with records as (
    select r.id, r.product_id, coalesce(p.title, 'Custom order') as product_title,
      coalesce(pr.username, 'Forever Link customer') as attribution,
      r.rating, r.body, r.created_at, r.is_featured,
      exists (
        select 1 from foreverlink_private.orders o
        where o.id = r.order_id and o.purchaser_id = r.profile_id and o.kind = 'paid'
          and o.paid_at is not null and o.released_at is not null
      ) as verified_purchase, 0::bigint as historical_count, pr.avatar_id
    from foreverlink_private.reviews r
    left join foreverlink_private.products p on p.id = r.product_id
    left join public.profiles pr on pr.id = r.profile_id
    where r.product_id is null or p.published
    union all
    select r.id, r.product_id, p.title, r.attribution, r.rating, r.body,
      r.review_date::timestamp at time zone 'UTC', r.is_featured,
      r.owner_confirmed_purchase, r.historical_helpful_count::bigint, null::smallint
    from foreverlink_private.legacy_reviews r
    join foreverlink_private.products p on p.id = r.product_id where p.published
  )
  select r.id, r.product_id, r.product_title, r.attribution, r.rating, r.body,
    r.created_at, r.is_featured, r.verified_purchase,
    r.historical_count + (select count(*) from foreverlink_private.review_helpful_votes v where v.review_id = r.id),
    exists (select 1 from foreverlink_private.review_helpful_votes v where v.review_id = r.id and v.account_id = p_viewer),
    coalesce(r.avatar_id, 1 + get_byte(uuid_send(r.id), 15) % 30)
  from records r
$$;
revoke all on function foreverlink_private.public_reviews(uuid) from public, anon, authenticated, service_role;
