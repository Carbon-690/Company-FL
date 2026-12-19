-- Synthetic review data stays inside this rollback-only local test.
begin;
create function pg_temp.review_assert(ok boolean, message text) returns void language plpgsql as $$
begin if ok is distinct from true then raise exception 'FAIL: %',message; end if; end $$;
select pg_temp.review_assert((select relrowsecurity from pg_class where oid='foreverlink_private.review_helpful_votes'::regclass),'votes use RLS');
select pg_temp.review_assert(not has_table_privilege('authenticated','foreverlink_private.review_helpful_votes','SELECT'),'voter identities are private');
select pg_temp.review_assert(not has_table_privilege('service_role','foreverlink_private.legacy_reviews','INSERT'),'legacy import is operator-only');
select pg_temp.review_assert(not has_function_privilege('anon','public.fl_reviews(text,uuid,jsonb)','EXECUTE'),'public direct RPC denied');
select pg_temp.review_assert(not has_function_privilege('authenticated','public.fl_reviews(text,uuid,jsonb)','EXECUTE'),'authenticated direct RPC denied');
select pg_temp.review_assert(has_function_privilege('service_role','public.fl_reviews(text,uuid,jsonb)','EXECUTE'),'server mediated RPC allowed');
select pg_temp.review_assert(not has_function_privilege('service_role','foreverlink_private.import_legacy_reviews(text,jsonb,text)','EXECUTE'),'server cannot import legacy evidence');

insert into auth.users(id,instance_id,aud,role,email,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,is_anonymous,created_at,updated_at) values
('f9000000-0000-4000-8000-000000000001','00000000-0000-0000-0000-000000000000','authenticated','authenticated','review-voter@example.invalid',now(),'{}','{}',false,now(),now()),
('f9000000-0000-4000-8000-000000000002','00000000-0000-0000-0000-000000000000','authenticated','authenticated','review-other@example.invalid',now(),'{}','{}',false,now(),now()),
('f9000000-0000-4000-8000-000000000003','00000000-0000-0000-0000-000000000000','authenticated','authenticated','review-unverified@example.invalid',null,'{}','{}',false,now(),now());

select pg_temp.review_assert(not has_column_privilege('anon','public.profiles','avatar_id','UPDATE'),'anonymous avatar changes denied');
select pg_temp.review_assert(not has_function_privilege('authenticated','foreverlink_private.public_reviews(uuid)','EXECUTE'),'no raw review access');
select pg_temp.review_assert((select bool_and(avatar_id between 1 and 30) from public.profiles),'defaults in range');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"f9000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
do $$
begin
 update public.profiles set avatar_id=1 where id='f9000000-0000-4000-8000-000000000001';
 if not found then raise exception 'FAIL: avatar change denied to owner'; end if;
 update public.profiles set avatar_id=9 where id='f9000000-0000-4000-8000-000000000002';
 if found then raise exception 'FAIL: another profile was writable'; end if;
 begin
  update public.profiles set avatar_id=31;
  raise exception 'FAIL: unknown portrait accepted';
 exception when check_violation then null; end;
 begin
  update public.profiles set avatar_id=0;
  raise exception 'FAIL: zero portrait accepted';
 exception when check_violation then null; end;
end $$;
reset role;

do $$
declare
 a uuid:='f9000000-0000-4000-8000-000000000001'; b uuid:='f9000000-0000-4000-8000-000000000002';
 sample jsonb:='[{"id":"test-legacy-1","productId":"xxx1","user":"Historical Test Customer","rating":3,"date":"2026-04-01","text":"Historical test review, rolled back.","isVerified":false,"isFeatured":true,"helpfulVotes":8,"avatarFallback":"gold"}]';
 result jsonb; item jsonb; legacy_id uuid; native_id uuid; order_id uuid; baseline integer;
begin
 baseline:=(public.fl_reviews('reviews.list',null,'{"product_id":"xxx1"}')->>'total')::integer;
 result:=foreverlink_private.import_legacy_reviews('rollback-test',sample,'Owner confirmation in isolated rollback test.');
 perform pg_temp.review_assert(result='{"imported":1,"existing":0}'::jsonb,'first import inserts exactly once');
 perform pg_temp.review_assert(foreverlink_private.import_legacy_reviews('rollback-test',sample,'Owner confirmation in isolated rollback test.')='{"imported":0,"existing":1}'::jsonb,'identical import is idempotent');
 begin
  perform foreverlink_private.import_legacy_reviews('rollback-test',jsonb_set(sample,'{0,helpfulVotes}','9'),'Owner confirmation in isolated rollback test.');
  raise exception 'FAIL: changed source overwrote provenance';
 exception when sqlstate 'P0001' then if sqlerrm like 'FAIL:%' then raise; end if; end;
 select id into legacy_id from foreverlink_private.legacy_reviews where source='rollback-test' and original_review_id='test-legacy-1';
 perform pg_temp.review_assert((select source_record=sample->0 and owner_confirmed_purchase and historical_helpful_count=8 from foreverlink_private.legacy_reviews where id=legacy_id),'source and owner confirmation preserved separately');
 result:=public.fl_reviews('reviews.list',null,'{"product_id":"xxx1"}');
 perform pg_temp.review_assert((result->>'total')::integer=baseline+1,'legacy records contribute to genuine total');
 select r into item from jsonb_array_elements(result->'reviews') r where r->>'id'=legacy_id::text;
 perform pg_temp.review_assert((item->>'avatar_id')::integer between 1 and 30,'legacy reviews have a fallback');
 perform pg_temp.review_assert((item->>'avatar_id')=(select r->>'avatar_id' from jsonb_array_elements(public.fl_reviews('reviews.featured',null,'{"limit":100}')->'reviews') r where r->>'id'=legacy_id::text),'legacy picture is stable across feeds');
 perform pg_temp.review_assert(item->>'attribution'='Historical Test Customer' and (item->>'verified_purchase')::boolean and (item->>'helpful_count')::integer=8 and not (item->>'viewer_has_voted')::boolean,'safe legacy projection uses operator confirmation');
 perform pg_temp.review_assert(not (item ?| array['profile_id','account_id','source_record','attestation','order_id','voters']),'public projection hides provenance and identities');
 begin update foreverlink_private.legacy_reviews set historical_helpful_count=9 where id=legacy_id; raise exception 'FAIL: provenance edited';
 exception when sqlstate 'P0001' then if sqlerrm like 'FAIL:%' then raise; end if; end;
 for i in 1..2 loop
  result:=public.fl_reviews('reviews.helpful',a,jsonb_build_object('review_id',legacy_id));
  perform pg_temp.review_assert((result->>'helpful_count')::integer=9 and (result->>'viewer_has_voted')::boolean,'retries count once');
 end loop;
 result:=public.fl_reviews('reviews.list',null,'{"product_id":"xxx1"}');
 select r into item from jsonb_array_elements(result->'reviews') r where r->>'id'=legacy_id::text;
 perform pg_temp.review_assert((item->>'helpful_count')::integer=9 and not (item->>'viewer_has_voted')::boolean,'public reader sees persisted total without voter state');
 result:=public.fl_reviews('reviews.list',b,'{"product_id":"xxx1"}');
 select r into item from jsonb_array_elements(result->'reviews') r where r->>'id'=legacy_id::text;
 perform pg_temp.review_assert(not (item->>'viewer_has_voted')::boolean,'another account does not inherit viewer vote');
 perform public.fl_reviews('reviews.helpful',b,jsonb_build_object('review_id',legacy_id));
 perform pg_temp.review_assert((select historical_helpful_count=8 from foreverlink_private.legacy_reviews where id=legacy_id),'account votes never mutate historical count');
 perform pg_temp.review_assert((select count(*)=2 from foreverlink_private.review_helpful_votes where review_id=legacy_id),'one row per actual voter');
 for i in 1..2 loop
  begin
   perform public.fl_reviews('reviews.helpful',case when i=1 then null else 'f9000000-0000-4000-8000-000000000003'::uuid end,jsonb_build_object('review_id',legacy_id));
   raise exception 'FAIL: unverified voting accepted';
  exception when sqlstate 'P0001' then if sqlerrm like 'FAIL:%' then raise; end if; end;
 end loop;
 begin perform public.fl_reviews('reviews.helpful',a,'{"review_id":"f9000000-0000-4000-8000-000000000099"}'); raise exception 'FAIL: unknown review accepted';
 exception when sqlstate 'P0001' then if sqlerrm like 'FAIL:%' then raise; end if; end;
 result:=public.fl_production('orders.draft',a,'{"product_id":"xxx1","request_key":"review-votes-test-order","personalization":{},"delivery":{}}');order_id:=(result->'order'->>'id')::uuid;
 begin perform public.fl_community('reviews.create',a,jsonb_build_object('order_id',order_id,'rating',5,'body','Unpaid unreleased order must not qualify.'));raise exception 'FAIL: native eligibility weakened';
 exception when sqlstate 'P0001' then if sqlerrm like 'FAIL:%' then raise; end if; end;
 update foreverlink_private.orders set paid_at=now(),ready_at=now(),released_at=now(),expires_at=now()+interval '6 months',retention_until=now()+interval '6 months 7 days',fulfilment_status='released' where id=order_id;
 result:=public.fl_community('reviews.create',a,jsonb_build_object('order_id',order_id,'rating',5,'body','Native review in isolated rollback test.'));native_id:=(result->'review'->>'id')::uuid;
 perform pg_temp.review_assert(result#>>'{review,avatar_id}'='1','created review shows the owner picture');
 update public.profiles set avatar_id=30 where id=a;
 update foreverlink_private.reviews set is_featured=true where id=native_id;
 perform pg_temp.review_assert(public.fl_community('reviews.eligibility',a,'{}')#>>'{reviews,0,avatar_id}'='30','account review reflects changed picture');
 select r into item from jsonb_array_elements(public.fl_reviews('reviews.featured',null,'{"limit":100}')->'reviews') r where r->>'id'=native_id::text;
 perform pg_temp.review_assert(item->>'avatar_id'='30' and not (item ?| array['profile_id','account_id','email','whatsapp_number','display_name','order_id']),'featured review shows updated picture without account details');
 select r into item from jsonb_array_elements(public.fl_reviews('reviews.list',b,'{"product_id":"xxx1","limit":100}')->'reviews') r where r->>'id'=native_id::text;
 perform pg_temp.review_assert(item->>'avatar_id'='30' and item->>'body'='Native review in isolated rollback test.','product reviews use the current picture without editing the review');
 result:=public.fl_reviews('reviews.helpful',b,jsonb_build_object('review_id',native_id));
 perform pg_temp.review_assert((result->>'helpful_count')::integer=1,'native review voting starts at zero');
 result:=public.fl_reviews('reviews.list',b,'{"product_id":"xxx1","limit":1,"offset":0}');
 perform pg_temp.review_assert(jsonb_array_length(result->'reviews')=1 and (result->>'total')::integer=baseline+2,'pagination keeps full genuine total');
 perform pg_temp.review_assert((result->>'average')::numeric=(select avg(rating) from (select rating from foreverlink_private.reviews where product_id='xxx1' union all select rating from foreverlink_private.legacy_reviews where product_id='xxx1') x),'average combines original ratings without fabrication');
 perform public.fl_community('reviews.delete',a,jsonb_build_object('review_id',native_id));
 perform pg_temp.review_assert(not exists(select 1 from foreverlink_private.review_helpful_votes where review_id=native_id),'native deletion cascades votes');
 delete from auth.users where id=b;
 perform pg_temp.review_assert((select count(*)=1 from foreverlink_private.review_helpful_votes where review_id=legacy_id),'account deletion cascades only account vote');
 delete from foreverlink_private.legacy_reviews where id=legacy_id;
 perform pg_temp.review_assert(not exists(select 1 from foreverlink_private.review_helpful_votes where review_id=legacy_id),'legacy deletion cascades votes');
end $$;
set local role authenticated;
do $$begin
 begin perform * from foreverlink_private.review_helpful_votes; raise exception 'FAIL: browser read voter identities'; exception when insufficient_privilege then null; end;
 begin insert into foreverlink_private.review_helpful_votes(review_id,account_id) values(gen_random_uuid(),gen_random_uuid()); raise exception 'FAIL: browser inserted vote'; exception when insufficient_privilege then null; end;
 begin perform foreverlink_private.import_legacy_reviews('forged','[]','Client cannot attest purchases.'); raise exception 'FAIL: browser imported evidence'; exception when insufficient_privilege then null; end;
end $$;
reset role;
rollback;
