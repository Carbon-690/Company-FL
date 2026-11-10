-- Focused purchaser-review/profile/admin/catalogue tests. Synthetic data always rolls back.
begin;
create function pg_temp.community_assert(ok boolean,message text) returns void language plpgsql as $$ begin if ok is distinct from true then raise exception 'FAIL: %',message; end if; end $$;
create function pg_temp.community_reject(action text,actor uuid,payload jsonb) returns void language plpgsql as $$ begin
 begin perform public.fl_community(action,actor,payload); exception when sqlstate 'P0001' then return; end;
 raise exception 'FAIL: accepted %',action;
end $$;
insert into auth.users(id,instance_id,aud,role,email,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,is_anonymous,created_at,updated_at) values
 ('f3000000-0000-4000-8000-000000000001','00000000-0000-0000-0000-000000000000','authenticated','authenticated','community-purchaser@example.invalid',now(),'{}','{}',false,now(),now()),
 ('f3000000-0000-4000-8000-000000000002','00000000-0000-0000-0000-000000000000','authenticated','authenticated','community-owner@example.invalid',now(),'{}','{}',false,now(),now()),
 ('f3000000-0000-4000-8000-000000000003','00000000-0000-0000-0000-000000000000','authenticated','authenticated','community-admin@example.invalid',now(),'{}','{}',false,now(),now()),
 ('f3000000-0000-4000-8000-000000000004','00000000-0000-0000-0000-000000000000','authenticated','authenticated','community-unverified@example.invalid',null,'{}','{}',false,now(),now());
insert into foreverlink_private.admin_users(user_id) values('f3000000-0000-4000-8000-000000000003');
select pg_temp.community_assert(not has_function_privilege('anon','public.fl_community(text,uuid,jsonb)','execute'),'public RPC denied');
select pg_temp.community_assert(not has_function_privilege('authenticated','public.fl_community(text,uuid,jsonb)','execute'),'browser direct RPC denied');
select pg_temp.community_assert(has_function_privilege('service_role','public.fl_community(text,uuid,jsonb)','execute'),'service RPC allowed');
select pg_temp.community_assert((select relrowsecurity from pg_class where oid='foreverlink_private.reviews'::regclass),'reviews RLS');
select pg_temp.community_assert(not has_table_privilege('authenticated','foreverlink_private.reviews','INSERT'),'reviews direct insert denied');
select pg_temp.community_assert((select username is null from public.profiles where id='f3000000-0000-4000-8000-000000000001'),'new account chooses its own handle');

do $$
declare
 a uuid:='f3000000-0000-4000-8000-000000000001'; b uuid:='f3000000-0000-4000-8000-000000000002'; admin_id uuid:='f3000000-0000-4000-8000-000000000003';
 result jsonb; review_id uuid; o uuid; o2 uuid; free_id uuid; custom_id uuid;
begin
 perform public.fl_community('profile.update',a,'{"username":"  Chosen_Name  ","display_name":"Customer","whatsapp_number":"+91 98765-43210"}');
 perform pg_temp.community_assert((select username='chosen_name' and whatsapp_number='+919876543210' from public.profiles where id=a),'username and phone normalization');
 perform pg_temp.community_reject('profile.update',b,'{"username":"CHOSEN_NAME"}');
 perform pg_temp.community_reject('profile.update',b,'{"username":"admin"}');
 perform pg_temp.community_reject('profile.update',b,'{"username":"ab"}');
 perform pg_temp.community_reject('profile.update',b,'{"whatsapp_number":"bad-number"}');
 perform pg_temp.community_reject('profile.update','f3000000-0000-4000-8000-000000000004','{"username":"unverified"}');
 perform pg_temp.community_reject('admin.members.add',a,jsonb_build_object('user_id',b));
 perform public.fl_community('admin.members.add',admin_id,jsonb_build_object('user_id',b));
 perform pg_temp.community_assert((select count(*)=2 from foreverlink_private.admin_users where user_id in (admin_id,b) and enabled),'multiple appointed administrators');
 begin update foreverlink_private.admin_users set enabled=false where user_id=b; raise exception 'FAIL: peer disabled'; exception when sqlstate 'P0001' then if sqlerrm like 'FAIL:%' then raise; end if; end;
 begin delete from foreverlink_private.admin_users where user_id=b; raise exception 'FAIL: peer removed'; exception when sqlstate 'P0001' then if sqlerrm like 'FAIL:%' then raise; end if; end;
 perform pg_temp.community_assert((public.fl_community('admin.members.lookup',admin_id,'{"email":"COMMUNITY-OWNER@EXAMPLE.INVALID"}')->'member'->>'user_id')=b::text,'admin lookup uses verified Auth authority');
 result:=public.fl_community('catalog.list',null,'{}');
 perform pg_temp.community_assert(exists(select 1 from jsonb_array_elements(result->'products') p where p->>'id'='xxx2' and p->>'title'='Melody Secret' and char_length(p->>'head_description')>0),'stable catalogue identity and content');
 perform pg_temp.community_assert((select bool_and(price_minor=0 and currency='INR') from foreverlink_private.products where kind='free'),'zero price identifies free products');
 perform pg_temp.community_reject('admin.catalog.update',admin_id,'{"product_id":"xxx1","image_url":"javascript:alert(1)"}');
 perform pg_temp.community_reject('admin.catalog.update',admin_id,'{"product_id":"xxx1","feature_badges":[{"label":"x","icon":"Untrusted"}]}');
 perform pg_temp.community_reject('admin.catalog.update',admin_id,'{"product_id":"xxx1","price_minor":-1}');
 perform pg_temp.community_reject('admin.catalog.update',admin_id,'{"product_id":"xxx1","currency":"USD"}');
 perform pg_temp.community_reject('admin.catalog.update',admin_id,'{"product_id":"xxx1","hosting_months":null}');
 result:=public.fl_production('orders.draft',a,'{"product_id":"xxx1","request_key":"community-paid-1","personalization":{},"delivery":{}}'); o:=(result->'order'->>'id')::uuid;
 perform pg_temp.community_reject('reviews.create',a,jsonb_build_object('order_id',o,'rating',5,'body','Purchased but not released yet.'));
 update foreverlink_private.orders set paid_at=now(),ready_at=now(),released_at=now(),expires_at=now()+interval '6 months',retention_until=now()+interval '6 months 7 days',fulfilment_status='released',current_owner_id=b where id=o;
 perform pg_temp.community_reject('reviews.create',b,jsonb_build_object('order_id',o,'rating',5,'body','Current ownership is not purchase.'));
 result:=public.fl_community('reviews.create',a,jsonb_build_object('order_id',o,'rating',5,'body','A real purchaser review in a rollback test.')); review_id:=(result->'review'->>'id')::uuid;
 perform pg_temp.community_assert(result->'review'->>'attribution'='chosen_name' and (result->'review'->>'is_featured')::boolean=false,'review attributed to username, starts unfeatured');
 perform pg_temp.community_assert(not(result->'review' ?| array['order_id','profile_id','email','whatsapp_number','customer_id']),'public review excludes private identifiers and contacts');
 perform pg_temp.community_reject('reviews.create',a,jsonb_build_object('order_id',o,'rating',4,'body','Duplicate order review is rejected.'));
 perform pg_temp.community_reject('reviews.create',a,jsonb_build_object('order_id',o,'rating',4,'body','Forged featured review attempt.','is_featured',true));
 perform pg_temp.community_reject('admin.reviews.feature',a,jsonb_build_object('review_id',review_id,'is_featured',true));
 perform public.fl_community('admin.reviews.feature',admin_id,jsonb_build_object('review_id',review_id,'is_featured',true));
 perform pg_temp.community_assert(exists(select 1 from jsonb_array_elements(public.fl_community('reviews.featured',null,'{}')->'reviews') r where r->>'id'=review_id::text),'admin featuring feeds homepage');
 begin update foreverlink_private.reviews set body='Changed body must fail' where id=review_id; raise exception 'FAIL: review edited'; exception when sqlstate 'P0001' then if sqlerrm like 'FAIL:%' then raise; end if; end;
 result:=public.fl_production('orders.draft',a,'{"product_id":"xxx1","request_key":"community-paid-2","personalization":{},"delivery":{}}'); o2:=(result->'order'->>'id')::uuid;
 update foreverlink_private.orders set paid_at=now(),ready_at=now(),released_at=now(),expires_at=now()+interval '6 months',retention_until=now()+interval '6 months 7 days',fulfilment_status='released' where id=o2;
 perform pg_temp.community_reject('reviews.create',a,jsonb_build_object('order_id',o2,'rating',4,'body','Second order does not bypass product review uniqueness.'));
 perform pg_temp.community_reject('reviews.delete',b,jsonb_build_object('review_id',review_id));
 perform public.fl_community('reviews.delete',a,jsonb_build_object('review_id',review_id));
 result:=public.fl_community('reviews.create',a,jsonb_build_object('order_id',o2,'rating',4,'body','Deleted then reposted on another purchased order.'));
 perform pg_temp.community_assert((result->'review'->>'is_featured')::boolean=false,'reposting never preserves admin featuring');
 result:=public.fl_production('orders.draft',a,'{"product_id":"xxx3","request_key":"community-free-1","personalization":{},"delivery":{}}'); free_id:=(result->'order'->>'id')::uuid;
 update foreverlink_private.orders set ready_at=now(),released_at=now(),expires_at=now()+interval '24 hours',retention_until=now()+interval '24 hours',fulfilment_status='released' where id=free_id;
 perform pg_temp.community_reject('reviews.create',a,jsonb_build_object('order_id',free_id,'rating',5,'body','A free claim does not qualify as a purchase.'));
 insert into foreverlink_private.orders(source,product_id,product_title,template_key,kind,purchaser_id,current_owner_id,request_subject,request_key,amount_minor,currency,status,hosting_months,ready_at,released_at,expires_at,retention_until)
 values('custom',null,'Private custom title and details','custom','paid',a,a,'user:'||a,'community-custom-review',9900,'INR','READY',6,now(),now(),now()+interval '6 months',now()+interval '6 months 7 days') returning id into custom_id;
 update foreverlink_private.orders set paid_at=now() where id=custom_id;
 result:=public.fl_community('reviews.create',a,jsonb_build_object('order_id',custom_id,'rating',5,'body','A custom purchase review with private details excluded.'));
 perform pg_temp.community_assert(result->'review'->>'product_title'='Custom order' and result->'review'->>'product_id' is null,'custom reviews public label hides private scope/title');
 perform public.fl_community('admin.reviews.feature',admin_id,jsonb_build_object('review_id',result->'review'->>'id','is_featured',true));
 perform pg_temp.community_assert((select count(*)>=1 from foreverlink_private.admin_activity where actor_id=admin_id),'sensitive administrator actions audited');
end $$;

-- Existing verified customer RLS continues to protect profile selection and editing.
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"f3000000-0000-4000-8000-000000000001","role":"authenticated"}',true);
select pg_temp.community_assert((select count(*)=1 from public.profiles),'profile reads remain own-account only');
update public.profiles set username='customer_renamed' where id='f3000000-0000-4000-8000-000000000001';
select pg_temp.community_assert((select username='customer_renamed' from public.profiles),'customer can select and change own handle');
reset role;
rollback;
