-- Owner-attested historical reviews stay distinct from order-backed new reviews.
-- This migration creates no customer records, orders, votes or legacy content.
create table foreverlink_private.legacy_reviews (
 id uuid primary key default gen_random_uuid(),
 source text not null check(char_length(source) between 1 and 120),
 original_review_id text not null check(char_length(original_review_id) between 1 and 120),
 product_id text not null references foreverlink_private.products(id) on delete restrict,
 attribution text not null check(char_length(attribution) between 1 and 160),
 rating integer not null check(rating between 1 and 5),
 body text not null check(char_length(body) between 10 and 3000),
 review_date date not null,
 is_featured boolean not null default false,
 owner_confirmed_purchase boolean not null check(owner_confirmed_purchase),
 historical_helpful_count integer not null default 0 check(historical_helpful_count between 0 and 1000000000),
 source_record jsonb not null check(jsonb_typeof(source_record)='object'),
 attestation text not null check(char_length(attestation) between 10 and 3000),
 imported_at timestamptz not null default now(),
 unique(source,original_review_id)
);
create index fl_legacy_reviews_product_date on foreverlink_private.legacy_reviews(product_id,review_date desc,id);
alter table foreverlink_private.legacy_reviews enable row level security;
revoke all on foreverlink_private.legacy_reviews from public,anon,authenticated,service_role;
comment on table foreverlink_private.legacy_reviews is 'Operator-only owner-attested legacy purchases. Exact source records, original IDs and dates are retained. Historical helpful totals are not account vote evidence. No synthetic orders are created.';

create function foreverlink_private.guard_legacy_review() returns trigger
language plpgsql set search_path='' as $$
begin
 raise exception using errcode='P0001',message='Legacy review provenance is immutable. Import a reviewed source instead.';
end;
$$;
create trigger fl_legacy_reviews_immutable before update on foreverlink_private.legacy_reviews for each row execute function foreverlink_private.guard_legacy_review();

create function foreverlink_private.import_legacy_reviews(p_source text,p_reviews jsonb,p_attestation text) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare item jsonb; existing foreverlink_private.legacy_reviews%rowtype; imported integer:=0; unchanged integer:=0;
begin
 if p_source is null or char_length(p_source) not between 1 and 120 or p_attestation is null or char_length(p_attestation) not between 10 and 3000
  or jsonb_typeof(p_reviews) is distinct from 'array' or jsonb_array_length(p_reviews)>1000 then
  raise exception using errcode='P0001',message='A reviewed source, owner attestation and review array are required.';
 end if;
 perform pg_advisory_xact_lock(hashtextextended('legacy-review-import:'||p_source,0));
 for item in select * from jsonb_array_elements(p_reviews) loop
  if jsonb_typeof(item) is distinct from 'object' or item-array['id','productId','user','rating','date','text','isVerified','isFeatured','helpfulVotes','avatarFallback']<>'{}'::jsonb
   or not(item ?& array['id','productId','user','rating','date','text','isVerified','isFeatured','helpfulVotes','avatarFallback'])
   or jsonb_typeof(item->'id') is distinct from 'string' or jsonb_typeof(item->'productId') is distinct from 'string'
   or jsonb_typeof(item->'user') is distinct from 'string' or jsonb_typeof(item->'text') is distinct from 'string'
   or jsonb_typeof(item->'rating') is distinct from 'number' or item->>'rating' !~ '^[1-5]$'
   or jsonb_typeof(item->'helpfulVotes') is distinct from 'number' or item->>'helpfulVotes' !~ '^[0-9]{1,10}$'
   or jsonb_typeof(item->'isVerified') is distinct from 'boolean' or jsonb_typeof(item->'isFeatured') is distinct from 'boolean'
   or jsonb_typeof(item->'avatarFallback') is distinct from 'string' or item->>'date' !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then
   raise exception using errcode='P0001',message='The legacy source contains an invalid review.';
  end if;
  select * into existing from foreverlink_private.legacy_reviews where source=p_source and original_review_id=item->>'id';
  if found then
   if existing.source_record is distinct from item or existing.attestation is distinct from p_attestation then
    raise exception using errcode='P0001',message='A legacy review ID already exists with different source evidence.';
   end if;
   unchanged:=unchanged+1;
  else
   insert into foreverlink_private.legacy_reviews(source,original_review_id,product_id,attribution,rating,body,review_date,is_featured,owner_confirmed_purchase,historical_helpful_count,source_record,attestation)
   values(p_source,item->>'id',item->>'productId',item->>'user',(item->>'rating')::integer,item->>'text',(item->>'date')::date,(item->>'isFeatured')::boolean,true,(item->>'helpfulVotes')::integer,item,p_attestation);
   imported:=imported+1;
  end if;
 end loop;
 return jsonb_build_object('imported',imported,'existing',unchanged);
end;
$$;
revoke all on function foreverlink_private.import_legacy_reviews(text,jsonb,text) from public,anon,authenticated,service_role;

create table foreverlink_private.review_helpful_votes (
 review_id uuid not null,
 account_id uuid not null references auth.users(id) on delete cascade,
 native_review_id uuid references foreverlink_private.reviews(id) on delete cascade,
 legacy_review_id uuid references foreverlink_private.legacy_reviews(id) on delete cascade,
 created_at timestamptz not null default now(),
 primary key(review_id,account_id),
 check(num_nonnulls(native_review_id,legacy_review_id)=1 and review_id=coalesce(native_review_id,legacy_review_id))
);
create index fl_review_votes_account on foreverlink_private.review_helpful_votes(account_id);
create index fl_review_votes_native on foreverlink_private.review_helpful_votes(native_review_id) where native_review_id is not null;
create index fl_review_votes_legacy on foreverlink_private.review_helpful_votes(legacy_review_id) where legacy_review_id is not null;
alter table foreverlink_private.review_helpful_votes enable row level security;
revoke all on foreverlink_private.review_helpful_votes from public,anon,authenticated,service_role;
comment on table foreverlink_private.review_helpful_votes is 'One affirmative Helpful vote per verified permanent account and review. Only the service-mediated fl_reviews RPC may record votes. Never return account IDs publicly.';

create function foreverlink_private.public_reviews(p_viewer uuid default null) returns table (
 id uuid,product_id text,product_title text,attribution text,rating integer,body text,created_at timestamptz,is_featured boolean,verified_purchase boolean,helpful_count bigint,viewer_has_voted boolean
)
language sql stable security invoker set search_path='' as $$
 with records as (
  select r.id,r.product_id,coalesce(p.title,'Custom order') as product_title,coalesce(pr.username,'Forever Link customer') as attribution,r.rating,r.body,r.created_at,r.is_featured,
   exists(select 1 from foreverlink_private.orders o where o.id=r.order_id and o.purchaser_id=r.profile_id and o.kind='paid' and o.paid_at is not null and o.released_at is not null) as verified_purchase,0::bigint as historical_count
  from foreverlink_private.reviews r left join foreverlink_private.products p on p.id=r.product_id left join public.profiles pr on pr.id=r.profile_id
  where r.product_id is null or p.published
  union all
  select r.id,r.product_id,p.title,r.attribution,r.rating,r.body,r.review_date::timestamp at time zone 'UTC',r.is_featured,r.owner_confirmed_purchase,r.historical_helpful_count::bigint
  from foreverlink_private.legacy_reviews r join foreverlink_private.products p on p.id=r.product_id where p.published
 )
 select r.id,r.product_id,r.product_title,r.attribution,r.rating,r.body,r.created_at,r.is_featured,r.verified_purchase,
  r.historical_count+(select count(*) from foreverlink_private.review_helpful_votes v where v.review_id=r.id),
  exists(select 1 from foreverlink_private.review_helpful_votes v where v.review_id=r.id and v.account_id=p_viewer)
 from records r
$$;
revoke all on function foreverlink_private.public_reviews(uuid) from public,anon,authenticated,service_role;

create function public.fl_reviews(p_action text,p_actor uuid default null,p_payload jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
declare verified boolean:=false; review_id uuid; native_id uuid; legacy_id uuid; v_limit integer; v_offset integer; total bigint; average numeric; result jsonb;
begin
 if jsonb_typeof(p_payload) is distinct from 'object' or p_action is null then raise exception using errcode='P0001',message='Invalid review request.'; end if;
 if p_actor is not null then
  select exists(select 1 from auth.users where id=p_actor and email is not null and email_confirmed_at is not null and not coalesce(is_anonymous,false)) into verified;
  if not verified then raise exception using errcode='P0001',message='A verified account is required.'; end if;
 end if;
 if p_action in ('reviews.list','reviews.featured') then
  if (p_action='reviews.list' and p_payload-array['product_id','limit','offset']<>'{}'::jsonb)
   or (p_action='reviews.featured' and p_payload-array['limit']<>'{}'::jsonb) then raise exception using errcode='P0001',message='Unexpected review fields.'; end if;
  v_limit:=least(greatest(coalesce((p_payload->>'limit')::integer,100),1),100);v_offset:=greatest(coalesce((p_payload->>'offset')::integer,0),0);
  if p_action='reviews.list' and not exists(select 1 from foreverlink_private.products where id=p_payload->>'product_id' and published) then raise exception using errcode='P0001',message='Product not found.'; end if;
  select count(*),avg(r.rating) into total,average from foreverlink_private.public_reviews(p_actor) r where (p_action='reviews.featured' and r.is_featured) or (p_action='reviews.list' and r.product_id=p_payload->>'product_id');
  select coalesce(jsonb_agg(to_jsonb(r) order by r.created_at desc,r.id),'[]') into result from (
   select * from foreverlink_private.public_reviews(p_actor) r where (p_action='reviews.featured' and r.is_featured) or (p_action='reviews.list' and r.product_id=p_payload->>'product_id') order by r.created_at desc,r.id limit v_limit offset v_offset
  ) r;
  return jsonb_build_object('reviews',result,'total',total,'average',average);
 elsif p_action='reviews.helpful' then
  if not verified then raise exception using errcode='P0001',message='Sign in with a verified account to mark a review helpful.'; end if;
  if p_payload-array['review_id']<>'{}'::jsonb or not(p_payload?'review_id') then raise exception using errcode='P0001',message='Choose a review.'; end if;
  review_id:=(p_payload->>'review_id')::uuid;
  select r.id into native_id from foreverlink_private.reviews r left join foreverlink_private.products p on p.id=r.product_id where r.id=review_id and (r.product_id is null or p.published) for share of r;
  if native_id is null then select r.id into legacy_id from foreverlink_private.legacy_reviews r join foreverlink_private.products p on p.id=r.product_id where r.id=review_id and p.published for share of r; end if;
  if native_id is null and legacy_id is null then raise exception using errcode='P0001',message='Review not found.'; end if;
  insert into foreverlink_private.review_helpful_votes(review_id,account_id,native_review_id,legacy_review_id) values(review_id,p_actor,native_id,legacy_id) on conflict do nothing;
  select jsonb_build_object('review_id',r.id,'helpful_count',r.helpful_count,'viewer_has_voted',r.viewer_has_voted) into result from foreverlink_private.public_reviews(p_actor) r where r.id=review_id;
  return result;
 end if;
 raise exception using errcode='P0001',message='Unknown review action.';
exception when invalid_text_representation or numeric_value_out_of_range or invalid_parameter_value then raise exception using errcode='P0001',message='The review request contains invalid values.';
end;
$$;
revoke all on function public.fl_reviews(text,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.fl_reviews(text,uuid,jsonb) to service_role;
