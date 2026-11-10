-- Production community catalogue, customer handles, append-only admin membership and purchaser reviews.
-- No sample contacts/orders/reviews are imported. Apply before production lifecycle migration.
create table if not exists foreverlink_private.migration_backups (
 name text primary key, data jsonb not null, created_at timestamptz not null default now()
);
alter table foreverlink_private.migration_backups enable row level security;
revoke all on foreverlink_private.migration_backups from public,anon,authenticated,service_role;
insert into foreverlink_private.migration_backups(name,data) values
 ('production_community_profiles_20261109',coalesce((select jsonb_agg(to_jsonb(p)) from public.profiles p),'[]')),
 ('production_community_products_20261109',coalesce((select jsonb_agg(to_jsonb(p)) from foreverlink_private.products p),'[]')),
 ('production_community_admin_users_20261109',coalesce((select jsonb_agg(to_jsonb(p)) from foreverlink_private.admin_users p),'[]'))
on conflict(name) do nothing;
alter table public.profiles drop constraint profiles_username_format;
alter table public.profiles alter column username drop default;
alter table public.profiles alter column username drop not null;
-- Generated references are not user-selected names. Auth UUIDs and every relationship remain intact.
alter table public.profiles disable trigger before_customer_profile_update;
update public.profiles set username=null where username ~ '^fl_[0-9a-f]{32}$';
alter table public.profiles enable trigger before_customer_profile_update;
alter table public.profiles drop constraint profiles_whatsapp_verification_requires_number;
alter table public.profiles drop column whatsapp_verified_at;
alter table public.profiles add constraint profiles_selected_username_format check (
  username is null or (username ~ '^[a-z][a-z0-9_]{2,23}$' and username not in ('admin','administrator','support','foreverlink','system','root','api','www','account','me'))
);
create unique index profiles_username_case_insensitive on public.profiles(lower(username)) where username is not null;
comment on column public.profiles.username is 'Optional until chosen by the customer; normalized lowercase handle, 3–24 ASCII letters/digits/underscore, starting with a letter. Auth UUID remains account identity.';
create or replace function foreverlink_private.guard_customer_profile_update() returns trigger
language plpgsql set search_path='' as $$
begin
  if new.id is distinct from old.id or new.created_at is distinct from old.created_at then
    raise exception using errcode='23514',message='Account identity and creation date cannot be changed.';
  end if;
  new.username := nullif(lower(btrim(new.username)),'');
  if old.username is not null and new.username is null then
    raise exception using errcode='23514',message='Choose a username instead of clearing your selected username.';
  end if;
  new.display_name:=nullif(btrim(new.display_name),'');
  new.whatsapp_number:=nullif(regexp_replace(btrim(new.whatsapp_number),'[[:space:]().-]','','g'),'');
  new.updated_at:=clock_timestamp();
  return new;
end;
$$;
grant update(username) on public.profiles to authenticated;

alter table foreverlink_private.admin_users drop column singleton;
alter table foreverlink_private.admin_users add column appointed_by uuid references auth.users(id) on delete set null;
create index fl_admin_appointed_by on foreverlink_private.admin_users(appointed_by);
create function foreverlink_private.guard_admin_membership() returns trigger
language plpgsql set search_path='' as $$
begin
  if tg_op='DELETE' then raise exception using errcode='P0001',message='Administrator memberships cannot be removed.'; end if;
  if tg_op='UPDATE' and (new.user_id is distinct from old.user_id or new.created_at is distinct from old.created_at
    or new.appointed_by is distinct from old.appointed_by or (old.enabled and not new.enabled)) then
    raise exception using errcode='P0001',message='Administrator memberships cannot be removed or disabled.';
  end if;
  return new;
end;
$$;
create trigger fl_admin_membership_guard before update or delete on foreverlink_private.admin_users for each row execute function foreverlink_private.guard_admin_membership();
comment on table foreverlink_private.admin_users is 'Multiple equal administrators; verified existing administrators may appoint verified accounts. Memberships are append-only; no peer removal or disabling. External compromised-account recovery revokes Auth sessions, with an audited operator procedure.';

-- Price zero is free. Existing product identity is preserved.
alter table foreverlink_private.products drop constraint products_check;
update foreverlink_private.products set price_minor=0,currency='INR' where kind='free';
alter table foreverlink_private.products alter column price_minor set not null;
alter table foreverlink_private.products alter column currency set not null;
alter table foreverlink_private.products alter column currency set default 'INR';
alter table foreverlink_private.products add constraint products_price_kind check (price_minor between 0 and 1000000000 and currency='INR' and kind=case when price_minor=0 then 'free' else 'paid' end);
alter table foreverlink_private.products add column tagline text not null default '' check(char_length(tagline)<=500);
alter table foreverlink_private.products add column head_description text not null default '' check(char_length(head_description)<=1000);
alter table foreverlink_private.products add column sub_description text not null default '' check(char_length(sub_description)<=15000);
alter table foreverlink_private.products add column personalization_description text not null default '' check(char_length(personalization_description)<=3000);
alter table foreverlink_private.products add column image_url text not null default '';
alter table foreverlink_private.products add column image_alt text not null default '' check(char_length(image_alt)<=300);
alter table foreverlink_private.products add column demo_url text;
alter table foreverlink_private.products add column feature_badges jsonb not null default '[]';
alter table foreverlink_private.products add column search_keywords text not null default '' check(char_length(search_keywords)<=20000);
alter table foreverlink_private.products add column categories text[] not null default '{}';
alter table foreverlink_private.products add column detail_steps jsonb not null default '[]';
alter table foreverlink_private.products add column hosting_months integer default 6;
alter table foreverlink_private.products add column template_version integer not null default 1 check(template_version between 1 and 1000);
update foreverlink_private.products set hosting_months=null where kind='free';
alter table foreverlink_private.products add constraint products_hosting check ((kind='free' and hosting_months is null) or (kind='paid' and hosting_months is not null and hosting_months between 1 and 120));
alter table foreverlink_private.products add constraint products_template_key_format check (template_key ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(template_key)<=100);
alter table foreverlink_private.products add constraint products_slug_format check(slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug)<=100);

create function foreverlink_private.valid_public_url(value text,allow_asset boolean default false) returns boolean
language sql immutable set search_path='' as $$
  select value is null or value='' or (char_length(value)<=2048 and (value ~ '^https://[A-Za-z0-9][A-Za-z0-9.-]*(:[0-9]{1,5})?(/[^[:space:]<>"\\]*)?$' or (allow_asset and value ~ '^/assets/[A-Za-z0-9_./-]+$' and value not like '%..%')))
$$;
create function foreverlink_private.valid_product_badges(value jsonb) returns boolean
language plpgsql immutable set search_path='' as $$
declare item jsonb;
begin
  if jsonb_typeof(value) is distinct from 'array' or jsonb_array_length(value)>12 then return false; end if;
  for item in select * from jsonb_array_elements(value) loop
    if jsonb_typeof(item) is distinct from 'object' or item-array['label','icon']<>'{}'::jsonb
      or jsonb_typeof(item->'label') is distinct from 'string' or char_length(btrim(item->>'label')) not between 1 and 40
      or jsonb_typeof(item->'icon') is distinct from 'string' or item->>'icon' not in ('Love','Timeline','Photos','Letter','Reveal','Music','Words','Interactive','Playful','Gift') then return false; end if;
  end loop;
  return true;
end;
$$;
create function foreverlink_private.valid_product_steps(value jsonb) returns boolean
language plpgsql immutable set search_path='' as $$
declare item jsonb;
begin
  if jsonb_typeof(value) is distinct from 'array' or jsonb_array_length(value)>8 then return false; end if;
  for item in select * from jsonb_array_elements(value) loop
    if jsonb_typeof(item) is distinct from 'object' or item-array['title','description']<>'{}'::jsonb
      or jsonb_typeof(item->'title') is distinct from 'string' or char_length(btrim(item->>'title')) not between 1 and 160
      or jsonb_typeof(item->'description') is distinct from 'string' or char_length(btrim(item->>'description')) not between 1 and 1000 then return false; end if;
  end loop;
  return true;
end;
$$;
alter table foreverlink_private.products add constraint products_public_urls check(foreverlink_private.valid_public_url(image_url,true) and foreverlink_private.valid_public_url(demo_url,false));
alter table foreverlink_private.products add constraint products_badges check(foreverlink_private.valid_product_badges(feature_badges));
alter table foreverlink_private.products add constraint products_steps check(foreverlink_private.valid_product_steps(detail_steps));
alter table foreverlink_private.products add constraint products_categories check(cardinality(categories)<=12 and categories<@array['love','birthday','anniversary','party','sorry','care']);

create or replace function foreverlink_private.product_projection(p foreverlink_private.products) returns jsonb
language sql stable set search_path='' as $$
 select jsonb_build_object('id',p.id,'slug',p.slug,'title',p.title,'kind',p.kind,'price_minor',p.price_minor,'currency',p.currency,'published',p.published,
 'template_key',p.template_key,'template_version',p.template_version,'tagline',p.tagline,'head_description',p.head_description,'sub_description',p.sub_description,
 'personalization_description',p.personalization_description,'image_url',p.image_url,'image_alt',p.image_alt,'demo_url',p.demo_url,
 'feature_badges',p.feature_badges,'search_keywords',p.search_keywords,'categories',p.categories,'detail_steps',p.detail_steps,
 'hosting_months',p.hosting_months,'hosting_value',case when p.kind='free' then 24 else p.hosting_months end,'hosting_unit',case when p.kind='free' then 'hours' else 'months' end)
$$;

create table foreverlink_private.reviews (
 id uuid primary key default gen_random_uuid(),
 order_id uuid not null unique references foreverlink_private.orders(id) on delete restrict,
 profile_id uuid references public.profiles(id) on delete set null,
 product_id text references foreverlink_private.products(id) on delete restrict,
 rating integer not null check(rating between 1 and 5),
 body text not null check(body=btrim(body) and char_length(body) between 10 and 3000),
 is_featured boolean not null default false,
 created_at timestamptz not null default now()
);
create unique index fl_review_purchaser_product on foreverlink_private.reviews(profile_id,product_id) where product_id is not null;
create index fl_reviews_product_date on foreverlink_private.reviews(product_id,created_at desc,id);
create index fl_reviews_featured on foreverlink_private.reviews(created_at desc,id) where is_featured;
create index fl_reviews_profile on foreverlink_private.reviews(profile_id,created_at desc);
alter table foreverlink_private.reviews enable row level security;
revoke all on foreverlink_private.reviews from public,anon,authenticated,service_role;
comment on table foreverlink_private.reviews is 'Published or deleted. Original paid purchaser of a released order only; free claims do not qualify as purchases. One review per purchaser/product; custom one per order. Body/rating cannot be edited, delete then repost. New records are unfeatured.';
create function foreverlink_private.guard_review() returns trigger
language plpgsql set search_path='' as $$
declare o foreverlink_private.orders%rowtype;
begin
 if tg_op='INSERT' then
   select * into o from foreverlink_private.orders where id=new.order_id for share;
   if not found or new.profile_id is null or o.purchaser_id is distinct from new.profile_id or o.product_id is distinct from new.product_id
      or o.kind<>'paid' or o.paid_at is null or (to_jsonb(o)->>'released_at') is null then
      raise exception using errcode='P0001',message='Only the original purchaser of a released paid gift may review it.';
   end if;
   new.is_featured:=false;
 elsif new.order_id is distinct from old.order_id or new.product_id is distinct from old.product_id or new.rating is distinct from old.rating
    or new.body is distinct from old.body or new.created_at is distinct from old.created_at
    or (new.profile_id is distinct from old.profile_id and new.profile_id is not null) then
   raise exception using errcode='P0001',message='Reviews cannot be edited. Delete your review and post again.';
 end if;
 return new;
end;
$$;
create trigger fl_reviews_guard before insert or update on foreverlink_private.reviews for each row execute function foreverlink_private.guard_review();
create function foreverlink_private.review_projection(r foreverlink_private.reviews) returns jsonb
language sql stable set search_path='' as $$
 select jsonb_build_object('id',r.id,'product_id',r.product_id,'product_title',coalesce(p.title,'Custom order'),'attribution',coalesce(pr.username,'Forever Link customer'),
 'rating',r.rating,'body',r.body,'created_at',r.created_at,'is_featured',r.is_featured)
 from (select 1) x left join foreverlink_private.products p on p.id=r.product_id left join public.profiles pr on pr.id=r.profile_id
$$;

create function public.fl_community(p_action text,p_actor uuid default null,p_payload jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 v_admin boolean:=false; v_verified boolean:=false; v_product foreverlink_private.products%rowtype;
 v_review foreverlink_private.reviews%rowtype; v_order foreverlink_private.orders%rowtype; v_profile public.profiles%rowtype;
 v_result jsonb; v_target uuid; v_limit integer; v_offset integer; v_total bigint; v_average numeric; v_email text;
begin
 if jsonb_typeof(p_payload) is distinct from 'object' or p_action is null then raise exception using errcode='P0001',message='Invalid request.'; end if;
 if p_actor is not null then
   select exists(select 1 from auth.users where id=p_actor and email is not null and email_confirmed_at is not null and not coalesce(is_anonymous,false)) into v_verified;
   if not v_verified then raise exception using errcode='P0001',message='A verified account is required.'; end if;
   select exists(select 1 from foreverlink_private.admin_users where user_id=p_actor and enabled) into v_admin;
 end if;
 if p_action like 'admin.%' and p_action<>'admin.status' and not v_admin then raise exception using errcode='P0001',message='Administrator access is required.'; end if;
 if p_action not in ('catalog.list','reviews.list','reviews.featured') and not v_verified then raise exception using errcode='P0001',message='Sign in to continue.'; end if;
 if p_action='catalog.list' then
   return jsonb_build_object('products',coalesce((select jsonb_agg(foreverlink_private.product_projection(p) order by p.position,p.id) from foreverlink_private.products p where p.published),'[]'));
 elsif p_action='admin.status' then
   return jsonb_build_object('is_admin',v_admin);
 elsif p_action='profile.get' then
   return jsonb_build_object('profile',(select to_jsonb(p) from public.profiles p where id=p_actor));
 elsif p_action='admin.activity.list' then
   return jsonb_build_object('activity',coalesce((select jsonb_agg(to_jsonb(x) order by x.created_at desc) from (select * from foreverlink_private.admin_activity order by created_at desc limit 100) x),'[]'));
 elsif p_action='profile.update' then
   if p_payload-array['username','display_name','whatsapp_number']<>'{}'::jsonb then raise exception using errcode='P0001',message='Unexpected profile fields.'; end if;
   update public.profiles set username=case when p_payload?'username' then nullif(lower(btrim(p_payload->>'username')),'') else username end,
    display_name=case when p_payload?'display_name' then nullif(btrim(p_payload->>'display_name'),'') else display_name end,
    whatsapp_number=case when p_payload?'whatsapp_number' then nullif(regexp_replace(btrim(p_payload->>'whatsapp_number'),'[[:space:]().-]','','g'),'') else whatsapp_number end where id=p_actor returning * into v_profile;
   if not found then raise exception using errcode='P0001',message='Profile is not available.'; end if;
   return jsonb_build_object('profile',to_jsonb(v_profile));
 elsif p_action='admin.members.list' then
   return jsonb_build_object('members',coalesce((select jsonb_agg(jsonb_build_object('user_id',a.user_id,'email',u.email,'username',p.username,'created_at',a.created_at) order by a.created_at) from foreverlink_private.admin_users a join auth.users u on u.id=a.user_id left join public.profiles p on p.id=a.user_id where a.enabled),'[]'));
 elsif p_action='admin.members.lookup' then
   v_email:=lower(btrim(p_payload->>'email'));
   select id into v_target from auth.users where lower(email)=v_email and email_confirmed_at is not null and not coalesce(is_anonymous,false);
   if v_target is null then raise exception using errcode='P0001',message='No verified account matches that email.'; end if;
   return jsonb_build_object('member',(select jsonb_build_object('user_id',u.id,'email',u.email,'username',p.username) from auth.users u left join public.profiles p on p.id=u.id where u.id=v_target));
 elsif p_action='admin.members.add' then
   v_target:=(p_payload->>'user_id')::uuid;
   if not exists(select 1 from auth.users where id=v_target and email is not null and email_confirmed_at is not null and not coalesce(is_anonymous,false)) then raise exception using errcode='P0001',message='Choose an existing verified account.'; end if;
   insert into foreverlink_private.admin_users(user_id,appointed_by) values(v_target,p_actor) on conflict(user_id) do nothing;
   if not exists(select 1 from foreverlink_private.admin_users where user_id=v_target and enabled) then raise exception using errcode='P0001',message='This membership requires operator recovery.'; end if;
   insert into foreverlink_private.admin_activity(actor_id,action,target_id) values(p_actor,p_action,v_target::text);
   return jsonb_build_object('member',(select jsonb_build_object('user_id',a.user_id,'email',u.email,'username',p.username,'created_at',a.created_at) from foreverlink_private.admin_users a join auth.users u on u.id=a.user_id left join public.profiles p on p.id=a.user_id where a.user_id=v_target));
 elsif p_action='admin.catalog.update' then
   if p_payload-array['product_id','title','slug','tagline','head_description','sub_description','personalization_description','image_url','image_alt','demo_url','feature_badges','search_keywords','categories','detail_steps','hosting_months','template_key','template_version','price_minor','currency','published','position']<>'{}'::jsonb then raise exception using errcode='P0001',message='Unexpected catalogue fields.'; end if;
   select * into v_product from foreverlink_private.products where id=p_payload->>'product_id' for update;
   if not found then raise exception using errcode='P0001',message='Product not found.'; end if;
   update foreverlink_private.products set
    title=case when p_payload?'title' then btrim(p_payload->>'title') else title end,
    slug=case when p_payload?'slug' then p_payload->>'slug' else slug end,
    price_minor=case when p_payload?'price_minor' then (p_payload->>'price_minor')::bigint else price_minor end,
    kind=case when coalesce((p_payload->>'price_minor')::bigint,price_minor)=0 then 'free' else 'paid' end,
    currency=case when p_payload?'currency' then p_payload->>'currency' else currency end,
    published=case when p_payload?'published' then (p_payload->>'published')::boolean else published end,
    position=case when p_payload?'position' then (p_payload->>'position')::integer else position end,
    template_key=case when p_payload?'template_key' then p_payload->>'template_key' else template_key end,
    template_version=case when p_payload?'template_version' then (p_payload->>'template_version')::integer else template_version end,
    hosting_months=case when coalesce((p_payload->>'price_minor')::bigint,price_minor)=0 then null when p_payload?'hosting_months' then (p_payload->>'hosting_months')::integer else coalesce(hosting_months,6) end,
    tagline=case when p_payload?'tagline' then btrim(p_payload->>'tagline') else tagline end,
    head_description=case when p_payload?'head_description' then btrim(p_payload->>'head_description') else head_description end,
    sub_description=case when p_payload?'sub_description' then btrim(p_payload->>'sub_description') else sub_description end,
    personalization_description=case when p_payload?'personalization_description' then btrim(p_payload->>'personalization_description') else personalization_description end,
    image_url=case when p_payload?'image_url' then p_payload->>'image_url' else image_url end,
    image_alt=case when p_payload?'image_alt' then btrim(p_payload->>'image_alt') else image_alt end,
    demo_url=case when p_payload?'demo_url' then nullif(p_payload->>'demo_url','') else demo_url end,
    feature_badges=case when p_payload?'feature_badges' then p_payload->'feature_badges' else feature_badges end,
    search_keywords=case when p_payload?'search_keywords' then p_payload->>'search_keywords' else search_keywords end,
    categories=case when p_payload?'categories' then array(select jsonb_array_elements_text(p_payload->'categories')) else categories end,
    detail_steps=case when p_payload?'detail_steps' then p_payload->'detail_steps' else detail_steps end,updated_at=now()
    where id=v_product.id returning * into v_product;
   insert into foreverlink_private.admin_activity(actor_id,action,target_id,details) values(p_actor,p_action,v_product.id,jsonb_build_object('fields',(select jsonb_agg(k) from jsonb_object_keys(p_payload) k)));
   return jsonb_build_object('product',foreverlink_private.product_projection(v_product));
 elsif p_action in ('reviews.list','reviews.featured','admin.reviews.list') then
   v_limit:=least(greatest(coalesce((p_payload->>'limit')::integer,100),1),100); v_offset:=greatest(coalesce((p_payload->>'offset')::integer,0),0);
   if p_action='reviews.list' and not exists(select 1 from foreverlink_private.products where id=p_payload->>'product_id' and published) then raise exception using errcode='P0001',message='Product not found.'; end if;
   select count(*),avg(r.rating) into v_total,v_average from foreverlink_private.reviews r
    where p_action='admin.reviews.list' or (p_action='reviews.featured' and r.is_featured) or (p_action='reviews.list' and r.product_id=p_payload->>'product_id');
   select coalesce(jsonb_agg(foreverlink_private.review_projection(x) order by x.created_at desc,x.id),'[]') into v_result
    from (select r.* from foreverlink_private.reviews r where p_action='admin.reviews.list' or (p_action='reviews.featured' and r.is_featured) or (p_action='reviews.list' and r.product_id=p_payload->>'product_id') order by r.created_at desc,r.id limit v_limit offset v_offset) x;
   return jsonb_build_object('reviews',v_result,'total',v_total,'average',v_average);
 elsif p_action in ('reviews.eligible','reviews.eligibility','reviews.mine') then
   return jsonb_build_object('orders',coalesce((select jsonb_agg(jsonb_build_object('id',o.id,'reference',o.reference,'product_id',o.product_id,'product_title',o.product_title) order by o.created_at desc) from foreverlink_private.orders o
    where o.purchaser_id=p_actor and o.kind='paid' and o.paid_at is not null and (to_jsonb(o)->>'released_at') is not null and (not(p_payload?'product_id') or o.product_id=p_payload->>'product_id')
    and not exists(select 1 from foreverlink_private.reviews r where r.profile_id=p_actor and (r.order_id=o.id or (r.product_id is not null and r.product_id=o.product_id)))),'[]'),
    'reviews',coalesce((select jsonb_agg(foreverlink_private.review_projection(r)||jsonb_build_object('order_id',r.order_id) order by r.created_at desc) from foreverlink_private.reviews r where r.profile_id=p_actor),'[]'));
 elsif p_action='reviews.create' then
   if p_payload-array['order_id','rating','body']<>'{}'::jsonb then raise exception using errcode='P0001',message='Unexpected review fields.'; end if;
   perform pg_advisory_xact_lock(hashtextextended('reviews:'||p_actor::text,0));
   select * into v_order from foreverlink_private.orders where id=(p_payload->>'order_id')::uuid for share;
   if not found or v_order.purchaser_id is distinct from p_actor or v_order.kind<>'paid' or v_order.paid_at is null or (to_jsonb(v_order)->>'released_at') is null then
    raise exception using errcode='P0001',message='Only the original purchaser of a released paid gift may review it.';
   end if;
   if not exists(select 1 from public.profiles where id=p_actor) then raise exception using errcode='P0001',message='Your profile is not available.'; end if;
   insert into foreverlink_private.reviews(order_id,profile_id,product_id,rating,body) values(v_order.id,p_actor,v_order.product_id,(p_payload->>'rating')::integer,btrim(p_payload->>'body')) returning * into v_review;
   return jsonb_build_object('review',foreverlink_private.review_projection(v_review));
 elsif p_action='reviews.delete' then
   delete from foreverlink_private.reviews where id=(p_payload->>'review_id')::uuid and profile_id=p_actor returning * into v_review;
   if not found then raise exception using errcode='P0001',message='Review not found or not permitted.'; end if;
   return jsonb_build_object('deleted',true);
 elsif p_action='admin.reviews.feature' then
   if jsonb_typeof(p_payload->'is_featured') is distinct from 'boolean' then raise exception using errcode='P0001',message='Choose whether this review is featured.'; end if;
   update foreverlink_private.reviews set is_featured=(p_payload->>'is_featured')::boolean where id=(p_payload->>'review_id')::uuid returning * into v_review;
   if not found then raise exception using errcode='P0001',message='Review not found.'; end if;
   insert into foreverlink_private.admin_activity(actor_id,action,target_id,details) values(p_actor,p_action,v_review.id::text,jsonb_build_object('is_featured',v_review.is_featured));
   return jsonb_build_object('review',foreverlink_private.review_projection(v_review));
 end if;
 raise exception using errcode='P0001',message='Unknown community action.';
exception
 when unique_violation then raise exception using errcode='P0001',message='This username or review already exists. Choose another username, or delete your existing review before reposting.';
 when invalid_text_representation or numeric_value_out_of_range or invalid_parameter_value or null_value_not_allowed or check_violation or not_null_violation then raise exception using errcode='P0001',message='The submitted values do not meet the field requirements.';
end;
$$;
revoke all on function public.fl_community(text,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.fl_community(text,uuid,jsonb) to service_role;
revoke all on function foreverlink_private.guard_admin_membership() from public,anon,authenticated,service_role;
revoke all on function foreverlink_private.guard_review() from public,anon,authenticated,service_role;
revoke all on function foreverlink_private.review_projection(foreverlink_private.reviews) from public,anon,authenticated,service_role;
revoke all on function foreverlink_private.valid_public_url(text,boolean) from public,anon,authenticated,service_role;
revoke all on function foreverlink_private.valid_product_badges(jsonb) from public,anon,authenticated,service_role;
revoke all on function foreverlink_private.valid_product_steps(jsonb) from public,anon,authenticated,service_role;

-- Public product copy/artwork comes from the existing approved catalogue, with IDs unchanged.
update foreverlink_private.products p set tagline=s.tagline,head_description=s.head_description,sub_description=s.sub_description,personalization_description=s.personalization_description,image_url=s.image_url,image_alt=s.image_alt,demo_url=s.demo_url,feature_badges=s.feature_badges,search_keywords=s.search_keywords,categories=s.categories,detail_steps=s.detail_steps from jsonb_to_recordset('[{"id":"xxx2","tagline":"A stunning music experience that unfolds into a breathtaking confession.","head_description":"Your song. Your words. A moment they won’t see coming.","sub_description":"Transform your favorite song into an unforgettable romantic gesture. The Cinematic Confession begins as an elegant, dark-mode music player, inviting your special someone to relax and read synchronized lyrics to a track you''ve chosen. But as the music swells, the experience seamlessly hijacks the screen—pushing the player into the background to reveal a deep, 3D cinematic overlay. As beautiful background videos crossfade, your true feelings are materialized on screen through a magical, glowing text reveal. Complete with interactive response buttons that link directly to your Instagram DMs, this is the ultimate, high-end digital confession designed to leave them speechless.","personalization_description":"Your words and a song that means something to you. The personalization step will guide you through this gift’s supported details.","image_url":"/assets/store/playground/illustration1.jpeg","image_alt":"Melody Secret illustrated cover","demo_url":"https://melody-secret.foreverlink.online/?orderId=DemoUrl2","feature_badges":[{"label":"Music","icon":"Music"},{"label":"Words","icon":"Words"},{"label":"Reveal","icon":"Reveal"},{"label":"Love","icon":"Love"}],"search_keywords":"Transform your favorite song into an unforgettable romantic gesture. The Cinematic Confession begins as an elegant, dark-mode music player, inviting your special someone to relax and read synchronized lyrics to a track you''ve chosen. But as the music swells, the experience seamlessly hijacks the screen—pushing the player into the background to reveal a deep, 3D cinematic overlay. As beautiful background videos crossfade, your true feelings are materialized on screen through a magical, glowing text reveal. Complete with interactive response buttons that link directly to your Instagram DMs, this is the ultimate, high-end digital confession designed to leave them speechless. crush secret admirer boyfriend girlfriend partner long distance confession propose day valentines just because anniversary cinematic dramatic romantic surprising premium music player lyric video hidden message audio-visual grand gesture instagram dm 3d reveal","categories":["love","anniversary"],"detail_steps":[{"title":"Choose your song","description":"Set the mood with a track that means something to you."},{"title":"Add your words","description":"Turn the feeling into a message that’s entirely yours."},{"title":"Let the moment unfold","description":"Music gives way to a cinematic confession."}]},{"id":"xxx1","tagline":"A breathtaking interactive journey through your love story.","head_description":"Your favourite memories. A love story only you could tell.","sub_description":"Surprise your partner with a cinematic digital experience designed to capture the magic of your unique bond. The Valentine Edition is a premium interactive journey that brings your cherished memories to life. Starting with a personalized passcode lock, the experience gently unfolds to reveal a live relationship timer, a scroll-linked milestone timeline, and a dynamic 3D photo gallery. Leave them smiling with a touch-to-reveal scratch card promise, an elegant digital envelope containing your deepest thoughts, and a playful ''runaway'' rejection button to ensure they say yes. Enhanced with liquid glass aesthetics, gentle haptic feedback, and a glowing confetti finale, this is more than a greeting—it’s an unforgettable digital keepsake.","personalization_description":"Your memories, photos and a personal letter. Explore the live preview to see the timeline, gallery and little surprises inside.","image_url":"/assets/store/playground/illustration2.jpeg","image_alt":"Valentine Edition illustrated cover","demo_url":"https://valentine-edition.foreverlink.online/?orderId=DemoUrl1","feature_badges":[{"label":"Love","icon":"Love"},{"label":"Timeline","icon":"Timeline"},{"label":"Photos","icon":"Photos"},{"label":"Letter","icon":"Letter"},{"label":"Reveal","icon":"Reveal"}],"search_keywords":"Surprise your partner with a cinematic digital experience designed to capture the magic of your unique bond. The Valentine Edition is a premium interactive journey that brings your cherished memories to life. Starting with a personalized passcode lock, the experience gently unfolds to reveal a live relationship timer, a scroll-linked milestone timeline, and a dynamic 3D photo gallery. Leave them smiling with a touch-to-reveal scratch card promise, an elegant digital envelope containing your deepest thoughts, and a playful ''runaway'' rejection button to ensure they say yes. Enhanced with liquid glass aesthetics, gentle haptic feedback, and a glowing confetti finale, this is more than a greeting—it’s an unforgettable digital keepsake. boyfriend girlfriend husband wife partner long distance soulmate fiance valentines anniversary propose day just because miss you promise day romantic cinematic playful heartfelt premium digital love letter memory lane interactive gift timeline proposal virtual hug scratch card couple gift","categories":["love","anniversary"],"detail_steps":[{"title":"Revisit your story","description":"Bring together the milestones that make your connection yours."},{"title":"Make room for memories","description":"Let your photos and a personal letter do the talking."},{"title":"Leave a little surprise","description":"A playful reveal makes the final moment feel even sweeter."}]},{"id":"xxx4","tagline":"A playful, interactive digital kiss that they can literally feel.","head_description":"A little playful. A little personal. All the way from you.","sub_description":"Bridge the distance with a passionate, gamified gesture wrapped in stunning modern design. ''Warm of Kiss'' transforms a simple greeting into an unforgettable sensory experience. Your partner begins by rapidly tapping their screen to ''charge up'' a glowing neon kiss meter, triggering bursts of emojis with every touch. Once fully charged, a beautiful frosted-glass envelope is unlocked, revealing a swipeable deck of your favorite shared photo memories. The journey culminates in a sweet, glowing finale complete with continuous particle bursts, a custom GIF, and your heartfelt final message. Built with breathtaking glassmorphism visuals and synchronized audio, it''s the ultimate modern romance package.","personalization_description":"Your shared photos and a heartfelt final message. The live preview shows the tap-to-unlock journey and photo deck.","image_url":"/assets/store/playground/illustration3.jpeg","image_alt":"Warm of Kiss illustrated cover","demo_url":"https://warm-of-kiss.foreverlink.online/?orderId=DemoUrl4","feature_badges":[{"label":"Love","icon":"Love"},{"label":"Interactive","icon":"Interactive"},{"label":"Letter","icon":"Letter"},{"label":"Photos","icon":"Photos"},{"label":"Reveal","icon":"Reveal"}],"search_keywords":"Bridge the distance with a passionate, gamified gesture wrapped in stunning modern design. ''Warm of Kiss'' transforms a simple greeting into an unforgettable sensory experience. Your partner begins by rapidly tapping their screen to ''charge up'' a glowing neon kiss meter, triggering bursts of emojis with every touch. Once fully charged, a beautiful frosted-glass envelope is unlocked, revealing a swipeable deck of your favorite shared photo memories. The journey culminates in a sweet, glowing finale complete with continuous particle bursts, a custom GIF, and your heartfelt final message. Built with breathtaking glassmorphism visuals and synchronized audio, it''s the ultimate modern romance package. husband wife partner fiance boyfriend girlfriend long distance kiss day valentines anniversary just because miss you playful passionate romantic modern affectionate digital kiss tap game glassmorphism photo deck interactive envelope long distance virtual care package free","categories":["love","anniversary"],"detail_steps":[{"title":"Start with a little play","description":"A tap-to-charge kiss meter builds up to the surprise."},{"title":"Open the memories","description":"A digital envelope reveals a deck of shared photos."},{"title":"Say it your way","description":"Finish the moment with your own heartfelt message."}]},{"id":"xxx3","tagline":"A digital hug to give them the warmth they need.","head_description":"For the days you wish a link could feel like a hug.","sub_description":"Send a warm hug across any distance with this delightful interactive experience. The journey begins with an adorable cinematic sequence: two bear rushing into a joyful, confetti-filled hug. As the dust settles, your personalized greeting drops onto the screen. The experience continues with an interactive digital envelope containing your private letter, followed by a premium, swipeable ''glass-card'' photo gallery showcasing your favorite memories. Perfectly synchronized with playful sound effects and wrapped in a charming pastel aesthetic, it’s the ultimate digital gesture to make someone smile and feel instantly loved.","personalization_description":"A personal greeting, your letter and shared photos. Explore the live preview for the animated hug, envelope and photo gallery.","image_url":"/assets/store/playground/illustration4.jpeg","image_alt":"Hold Me Close illustrated cover","demo_url":"https://hold-me-close.foreverlink.online/?orderId=DemoUrl3","feature_badges":[{"label":"Love","icon":"Love"},{"label":"Letter","icon":"Letter"},{"label":"Photos","icon":"Photos"},{"label":"Playful","icon":"Playful"}],"search_keywords":"Send a warm hug across any distance with this delightful interactive experience. The journey begins with an adorable cinematic sequence: two bear rushing into a joyful, confetti-filled hug. As the dust settles, your personalized greeting drops onto the screen. The experience continues with an interactive digital envelope containing your private letter, followed by a premium, swipeable ''glass-card'' photo gallery showcasing your favorite memories. Perfectly synchronized with playful sound effects and wrapped in a charming pastel aesthetic, it’s the ultimate digital gesture to make someone smile and feel instantly loved. partner long distance bestie girlfriend boyfriend friend miss you hug day just because cheer up valentines playful cute affectionate heartwarming sweet digital hug cute animation swipeable gallery digital envelope long distance kawaii care package free","categories":["care"],"detail_steps":[{"title":"Send a little warmth","description":"An animated bear hug sets the sweetest kind of mood."},{"title":"Put it into words","description":"A personal greeting and private letter carry your feeling."},{"title":"Stay in the moment","description":"A swipeable photo gallery brings your memories closer."}]},{"id":"xxx5","tagline":"A playful deck that unlocks a customized collection of your sweetest promises.","head_description":"Little promises. Inside jokes. A deck full of you.","sub_description":"Make them smile before they even read your words. ''Promises I Made'' is a highly interactive digital experience that begins with a fun, teasing mini-game—challenging your partner to ''catch the cat'' to unlock their surprise. Once completed, a beautifully animated digital envelope bursts open with magical sprinkles, revealing a 3D deck of interactive cards. Each card flips to showcase a custom photo or inside-joke meme alongside a personal promise you''ve written, before being playfully tossed aside to reveal the next. Wrapped in a vibrant, color-shifting aesthetic, it’s the perfect way to share your humor, affection, and deepest commitments.","personalization_description":"Your promises, photos and inside-joke images. The live preview shows the mini-game, envelope and interactive promise cards.","image_url":"/assets/store/playground/illustration5.jpeg","image_alt":"Promises I made illustrated cover","demo_url":"https://promises-i-made.foreverlink.online/?orderId=DemoUrl5","feature_badges":[{"label":"Playful","icon":"Playful"},{"label":"Interactive","icon":"Interactive"},{"label":"Photos","icon":"Photos"},{"label":"Letter","icon":"Letter"}],"search_keywords":"Make them smile before they even read your words. ''Promises I Made'' is a highly interactive digital experience that begins with a fun, teasing mini-game—challenging your partner to ''catch the cat'' to unlock their surprise. Once completed, a beautifully animated digital envelope bursts open with magical sprinkles, revealing a 3D deck of interactive cards. Each card flips to showcase a custom photo or inside-joke meme alongside a personal promise you''ve written, before being playfully tossed aside to reveal the next. Wrapped in a vibrant, color-shifting aesthetic, it’s the perfect way to share your humor, affection, and deepest commitments. boyfriend girlfriend partner crush long distance husband wife just because apology anniversary valentines promise day playful teasing sweet gamified humorous mini-game catch the cat promise cards interactive envelope photo deck gamified gift memes free","categories":["love","anniversary","sorry"],"detail_steps":[{"title":"Catch a little joy","description":"A teasing mini-game makes them smile before the reveal."},{"title":"Make your promises","description":"Pair your words with the photos and jokes only you share."},{"title":"Let each one unfold","description":"An interactive deck reveals your promises, one card at a time."}]}]'::jsonb) as s(id text,tagline text,head_description text,sub_description text,personalization_description text,image_url text,image_alt text,demo_url text,feature_badges jsonb,search_keywords text,categories text[],detail_steps jsonb) where p.id=s.id;
