-- Run after admin_catalog_lifecycle. Synthetic data is rolled back.
begin;
create function pg_temp.catalog_assert(ok boolean,message text) returns void language plpgsql as $$ begin
 if ok is distinct from true then raise exception 'FAIL: %',message; end if;
end $$;
insert into auth.users(id,instance_id,aud,role,email,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,is_anonymous,created_at,updated_at) values
 ('f7000000-0000-4000-8000-000000000001','00000000-0000-0000-0000-000000000000','authenticated','authenticated','catalog-admin@example.invalid',now(),'{}','{}',false,now(),now()),
 ('f7000000-0000-4000-8000-000000000002','00000000-0000-0000-0000-000000000000','authenticated','authenticated','catalog-buyer@example.invalid',now(),'{}','{}',false,now(),now());
insert into foreverlink_private.admin_users(user_id) values('f7000000-0000-4000-8000-000000000001');
do $$
declare
 admin_id uuid:='f7000000-0000-4000-8000-000000000001'; buyer_id uuid:='f7000000-0000-4000-8000-000000000002';
 payload jsonb:='{"title":"New gift","slug":"catalog-test-gift","template_key":"hold-me-close","template_version":2,"price_minor":12500,"hosting_months":9,"tagline":"For someone special","catalog_label":"New"}';
 result jsonb; gift_id text; v_order_id uuid; before_order jsonb; before_personalization jsonb; invalid jsonb; v_action text; cover_id uuid;
begin
 foreach v_action in array array['admin.catalog.create','admin.catalog.remove'] loop
   begin perform public.fl_production(v_action,buyer_id,case when v_action='admin.catalog.create' then payload else '{"product_id":"xxx1"}'::jsonb end); raise exception 'FAIL: non-admin % accepted',v_action;
   exception when sqlstate 'P0001' then if sqlerrm like 'FAIL:%' then raise; end if; end;
   begin perform public.fl_production(v_action,null,payload); raise exception 'FAIL: anonymous % accepted',v_action;
   exception when sqlstate 'P0001' then if sqlerrm like 'FAIL:%' then raise; end if; end;
 end loop;
 result:=public.fl_production('admin.catalog.create',admin_id,payload); gift_id:=result->'product'->>'id';
 perform pg_temp.catalog_assert(gift_id is not null and result->'product'->>'title'='New gift' and result->'product'->>'published'='false','new gift returns server identity as a draft');
 perform pg_temp.catalog_assert(result->'product'->>'price_minor'='12500' and result->'product'->>'hosting_months'='9' and result->'product'->>'catalog_label'='New','create preserves editable catalog settings');
 perform pg_temp.catalog_assert(exists(select 1 from jsonb_array_elements(public.fl_production('admin.overview',admin_id,'{}')->'products') p where p->>'id'=gift_id),'draft appears in admin catalog');
 perform pg_temp.catalog_assert(not exists(select 1 from jsonb_array_elements(public.fl_production('catalog.list',null,'{}')->'products') p where p->>'id'=gift_id),'draft is hidden publicly');
 begin perform public.fl_production('admin.catalog.create',admin_id,payload); raise exception 'FAIL: duplicate slug accepted';
 exception when sqlstate 'P0001' then if sqlerrm like 'FAIL:%' then raise; end if; end;
 for invalid in select value from jsonb_array_elements('[{"title":""},{"slug":"Bad Slug"},{"template_key":"unknown"},{"template_version":999},{"price_minor":-1},{"price_minor":1.5},{"published":true},{"published":"false"},{"hosting_months":0},{"catalog_label":"invalid"},{"removed_at":null},{"product_id":"client-id"},{"categories":null}]') loop
   begin perform public.fl_production('admin.catalog.create',admin_id,payload||'{"slug":"catalog-invalid-gift"}'::jsonb||invalid); raise exception 'FAIL: invalid creation accepted %',invalid;
   exception when sqlstate 'P0001' then if sqlerrm like 'FAIL:%' then raise; end if; end;
 end loop;
 update foreverlink_private.template_releases set enabled=false where template_key='hold-me-close' and template_version=2;
 begin perform public.fl_production('admin.catalog.create',admin_id,payload||'{"slug":"catalog-inactive-gift"}'::jsonb); raise exception 'FAIL: inactive template accepted';
 exception when sqlstate 'P0001' then if sqlerrm like 'FAIL:%' then raise; end if; end;
 update foreverlink_private.template_releases set enabled=true where template_key='hold-me-close' and template_version=2;
 insert into foreverlink_private.catalog_media(product_id,status,url,legacy_url,alt,ready_at) values(gift_id,'ready','/assets/store/gift-1.webp','/assets/store/gift-1.webp','Cover',now()) returning id into cover_id;
 result:=public.fl_production('admin.catalog.update',admin_id,jsonb_build_object('product_id',gift_id,'published',true,'position',42));
 perform pg_temp.catalog_assert(result->'product'->>'position'='42','save returns Store position');
 perform pg_temp.catalog_assert(exists(select 1 from jsonb_array_elements(public.fl_production('admin.overview',admin_id,'{}')->'products') p
   where p->>'id'=gift_id and p->>'position'='42'),'Admin can reopen the saved Store position');
 perform pg_temp.catalog_assert(exists(select 1 from jsonb_array_elements(public.fl_production('catalog.list',null,'{}')->'products') p
   where p->>'id'=gift_id and not (p?'position')),'ordering stays out of the public product response');
 result:=public.fl_production('orders.draft',buyer_id,jsonb_build_object('product_id',gift_id,'request_key','catalog-existing-order')); v_order_id:=(result->'order'->>'id')::uuid;
 select to_jsonb(o) into before_order from foreverlink_private.orders o where id=v_order_id;
 select to_jsonb(p) into before_personalization from foreverlink_private.personalizations p where p.order_id=v_order_id;
 result:=public.fl_production('admin.catalog.remove',admin_id,jsonb_build_object('product_id',gift_id));
 perform pg_temp.catalog_assert(result=jsonb_build_object('removed',true,'product_id',gift_id),'remove returns concrete removed identity');
 perform pg_temp.catalog_assert((select removed_at is not null and not published from foreverlink_private.products where id=gift_id),'remove archives the product');
 perform pg_temp.catalog_assert((select to_jsonb(o)=before_order from foreverlink_private.orders o where id=v_order_id),'removal preserves existing order and saved price/template/hosting');
 perform pg_temp.catalog_assert((select to_jsonb(p)=before_personalization from foreverlink_private.personalizations p where p.order_id=v_order_id),'removal preserves existing personalization');
 perform pg_temp.catalog_assert(exists(select 1 from foreverlink_private.catalog_media where id=cover_id and status='ready'),'removal preserves catalogue media');
 perform pg_temp.catalog_assert((public.fl_production('orders.get',buyer_id,jsonb_build_object('order_id',v_order_id))->'order'->>'id')::uuid=v_order_id,'existing order remains accessible');
 perform pg_temp.catalog_assert(not exists(select 1 from jsonb_array_elements(public.fl_production('catalog.list',null,'{}')->'products') p where p->>'id'=gift_id),'removed gift is hidden publicly');
 perform pg_temp.catalog_assert(not exists(select 1 from jsonb_array_elements(public.fl_production('admin.overview',admin_id,'{}')->'products') p where p->>'id'=gift_id),'removed gift stays absent on admin refresh');
 begin perform public.fl_production('orders.draft',buyer_id,jsonb_build_object('product_id',gift_id,'request_key','catalog-new-order')); raise exception 'FAIL: removed gift accepted new order';
 exception when sqlstate 'P0001' then if sqlerrm like 'FAIL:%' then raise; end if; end;
 begin perform public.fl_production('admin.catalog.update',admin_id,jsonb_build_object('product_id',gift_id,'published',true)); raise exception 'FAIL: removed gift republished through stale editor';
 exception when sqlstate 'P0001' then if sqlerrm like 'FAIL:%' then raise; end if; end;
 begin perform public.fl_catalog_media('admin.catalog.media.pending',admin_id,jsonb_build_object('product_id',gift_id)); raise exception 'FAIL: removed gift media editor accepted';
 exception when sqlstate 'P0001' then if sqlerrm like 'FAIL:%' then raise; end if; end;
 perform public.fl_production('admin.catalog.remove',admin_id,jsonb_build_object('product_id',gift_id));
 perform pg_temp.catalog_assert((select count(*)=1 from foreverlink_private.admin_activity where action='admin.catalog.create' and target_id=gift_id),'creation is audited once');
 perform pg_temp.catalog_assert((select count(*)=1 from foreverlink_private.admin_activity where action='admin.catalog.remove' and target_id=gift_id),'idempotent removal audited once');
 perform pg_temp.catalog_assert(not has_function_privilege('anon','public.fl_catalog_lifecycle(text,uuid,jsonb)','execute') and not has_function_privilege('authenticated','public.fl_catalog_lifecycle(text,uuid,jsonb)','execute'),'browser roles cannot invoke lifecycle RPC');
 result:=public.fl_production('admin.catalog.create',admin_id,'{"title":"Free draft","slug":"catalog-free-draft","template_key":"hold-me-close"}');
 perform pg_temp.catalog_assert(result->'product'->>'price_minor'='0' and result->'product'->>'template_version'='2' and result->'product'->>'hosting_value'='24','minimal creation uses free hosting and supported version defaults');
end $$;
rollback;
