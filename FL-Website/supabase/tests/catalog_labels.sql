-- Run after the catalogue-label migration. All synthetic data and changes roll back.
begin;
create function pg_temp.label_assert(ok boolean,message text) returns void language plpgsql as $$ begin
 if ok is distinct from true then raise exception 'FAIL: %',message; end if;
end $$;
insert into auth.users(id,instance_id,aud,role,email,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,is_anonymous,created_at,updated_at) values
 ('f5000000-0000-4000-8000-000000000001','00000000-0000-0000-0000-000000000000','authenticated','authenticated','labels-admin@example.invalid',now(),'{}','{}',false,now(),now()),
 ('f5000000-0000-4000-8000-000000000002','00000000-0000-0000-0000-000000000000','authenticated','authenticated','labels-customer@example.invalid',now(),'{}','{}',false,now(),now());
insert into foreverlink_private.admin_users(user_id) values('f5000000-0000-4000-8000-000000000001');
do $$
declare
 admin_id uuid:='f5000000-0000-4000-8000-000000000001'; result jsonb; label text; invalid jsonb; previous_price bigint;
begin
 perform pg_temp.label_assert((select count(*)=3 and bool_and(catalog_label='Free') from foreverlink_private.products where id in ('xxx3','xxx4','xxx5')),'existing Free labels backfilled by identity');
 select price_minor into previous_price from foreverlink_private.products where id='xxx1';
 foreach label in array array['Trending','Most popular','New','Featured','Free'] loop
   result:=public.fl_production('admin.catalog.update',admin_id,jsonb_build_object('product_id','xxx1','catalog_label',label));
   perform pg_temp.label_assert(result->'product'->>'catalog_label'=label,'save returns selected label');
   perform pg_temp.label_assert(exists(select 1 from jsonb_array_elements(public.fl_production('catalog.list',null,'{}')->'products') p where p->>'id'='xxx1' and p->>'catalog_label'=label),'public catalogue returns saved label');
 end loop;
 perform public.fl_production('admin.catalog.update',admin_id,'{"product_id":"xxx1","image_alt":"Label test"}');
 perform pg_temp.label_assert((select catalog_label='Free' and price_minor=previous_price from foreverlink_private.products where id='xxx1'),'omitted label preserved and pricing unchanged');
 result:=public.fl_production('admin.catalog.update',admin_id,'{"product_id":"xxx1","catalog_label":null}');
 perform pg_temp.label_assert(result->'product'->'catalog_label'='null'::jsonb,'explicit null clears label');
 for invalid in select value from jsonb_array_elements('["","free","New ",[],["New"],{},false,1]'::jsonb) loop
   begin
     perform public.fl_production('admin.catalog.update',admin_id,jsonb_build_object('product_id','xxx1','catalog_label',invalid));
     raise exception 'FAIL: accepted invalid catalogue label %',invalid;
   exception when sqlstate 'P0001' then if sqlerrm like 'FAIL:%' then raise; end if;
   end;
 end loop;
 begin
   perform public.fl_production('admin.catalog.update','f5000000-0000-4000-8000-000000000002','{"product_id":"xxx1","catalog_label":"New"}');
   raise exception 'FAIL: non-admin label update accepted';
 exception when sqlstate 'P0001' then if sqlerrm like 'FAIL:%' then raise; end if;
 end;
 begin
   update foreverlink_private.products set catalog_label='invalid' where id='xxx1';
   raise exception 'FAIL: invalid label bypassed table constraint';
 exception when check_violation then null;
 end;
end $$;
rollback;
