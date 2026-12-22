-- Exercise the public API dispatch with disposable catalogue rows.
begin;
insert into auth.users(id,instance_id,aud,role,email,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,is_anonymous,created_at,updated_at)
values ('f7100000-0000-4000-8000-000000000001','00000000-0000-0000-0000-000000000000','authenticated','authenticated','reorder-admin@example.invalid',now(),'{}','{}',false,now(),now()),
       ('f7100000-0000-4000-8000-000000000002','00000000-0000-0000-0000-000000000000','authenticated','authenticated','reorder-buyer@example.invalid',now(),'{}','{}',false,now(),now());
insert into foreverlink_private.admin_users(user_id) values('f7100000-0000-4000-8000-000000000001');
update foreverlink_private.products set published=false where published;
insert into foreverlink_private.products(id,title,slug,template_key,template_version,kind,price_minor,currency,hosting_months,published,position,removed_at)
values ('order-a','A','order-a','hold-me-close',2,'free',0,'INR',null,true,1,null),
       ('order-b','B','order-b','hold-me-close',2,'paid',6900,'INR',6,true,1,null),
       ('order-c','C','order-c','hold-me-close',2,'free',0,'INR',null,true,99,null),
       ('order-d','Draft','order-d','hold-me-close',2,'free',0,'INR',null,false,100,null),
       ('order-e','Removed','order-e','hold-me-close',2,'free',0,'INR',null,false,101,now());

do $$
declare
  admin_id uuid := 'f7100000-0000-4000-8000-000000000001';
  actor uuid;
  payload jsonb := '{"expected_order":["order-a","order-b","order-c"],"product_ids":["order-c","order-b","order-a"]}';
  invalid jsonb;
  result jsonb;
  before_rows jsonb;
  ids jsonb;
begin
  if has_function_privilege('anon','foreverlink_private.reorder_catalog(uuid,jsonb)','execute')
    or has_function_privilege('authenticated','foreverlink_private.reorder_catalog(uuid,jsonb)','execute')
    or has_function_privilege('service_role','foreverlink_private.reorder_catalog(uuid,jsonb)','execute') then
    raise exception 'Direct execution bypasses the admin gate';
  end if;
  foreach actor in array array[null,'f7100000-0000-4000-8000-000000000002']::uuid[] loop
    begin
      perform public.fl_production('admin.catalog.reorder',actor,payload);
      raise exception 'FAIL: accepted non-admin';
    exception when sqlstate 'P0001' then
      if sqlerrm not ilike '%administrator%' then raise; end if;
    end;
  end loop;
  select jsonb_agg(case when published then to_jsonb(p)-'updated_at'-'position' else to_jsonb(p) end order by id)
    into before_rows from foreverlink_private.products p;
  for invalid in select value from jsonb_array_elements('[
    {"product_ids":null},{"product_ids":["order-b","order-a"]},{"product_ids":["order-a","order-a","order-c"]},
    {"product_ids":["order-a","order-d","order-c"]},{"product_ids":["order-a","order-e","order-c"]},
    {"product_ids":["order-a","unknown","order-c"]},{"expected_order":["order-b","order-a","order-c"]},
    {"published":true}
  ]') loop
    begin
      perform public.fl_production('admin.catalog.reorder',admin_id,payload||invalid);
      raise exception 'FAIL: invalid order accepted %',invalid;
    exception when sqlstate 'P0001' then
      if sqlerrm like 'FAIL:%' then raise; end if;
    end;
  end loop;
  result := public.fl_production('admin.catalog.reorder',admin_id,payload);
  if result->'products' is distinct from public.fl_production('admin.overview',admin_id,'{}')->'products' then
    raise exception 'Saved catalogue disagrees with a fresh admin read';
  end if;
  if (select array_agg(position order by id) from foreverlink_private.products where published) is distinct from array[3,2,1] then
    raise exception 'Positions should be consecutive even after ties and gaps';
  end if;
  perform public.fl_production('admin.catalog.reorder',admin_id,payload);
  if (select count(*) from foreverlink_private.admin_activity where actor_id=admin_id and action='admin.catalog.reorder') <> 1 then
    raise exception 'A retry should not duplicate the audit entry';
  end if;
  begin
    perform public.fl_production('admin.catalog.reorder',admin_id,payload||'{"product_ids":["order-b","order-c","order-a"]}'::jsonb);
    raise exception 'FAIL: stale order overwrote a newer save';
  exception when sqlstate 'P0001' then
    if sqlerrm not ilike '%refresh%' then raise; end if;
  end;
  result := public.fl_production('catalog.list',null,'{}');
  select jsonb_agg(p->>'id' order by i) into ids from jsonb_array_elements(result->'products') with ordinality as gifts(p,i);
  if ids is distinct from payload->'product_ids' or exists(select from jsonb_array_elements(result->'products') p where p?'position') then
    raise exception 'Store order or public projection is wrong';
  end if;
  if before_rows is distinct from (select jsonb_agg(case when published then to_jsonb(p)-'updated_at'-'position' else to_jsonb(p) end order by id)
    from foreverlink_private.products p) then
    raise exception 'Reorder changed unrelated product data';
  end if;
end $$;
rollback;
