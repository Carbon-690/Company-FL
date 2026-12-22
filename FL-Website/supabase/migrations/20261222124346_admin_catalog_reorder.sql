-- Only the published list is arranged. Keep draft and retired listings intact.
create function foreverlink_private.reorder_catalog(p_actor uuid, p_payload jsonb)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  previous_ids jsonb;
  requested_ids jsonb := p_payload->'product_ids';
  expected_ids jsonb := p_payload->'expected_order';
begin
  if p_payload - array['product_ids','expected_order'] <> '{}'::jsonb
    or jsonb_typeof(requested_ids) is distinct from 'array'
    or jsonb_typeof(expected_ids) is distinct from 'array' then
    raise exception using errcode='P0001', message='Choose a valid store order.';
  end if;

  -- Serialize with other saves, including publication and removal. Public
  -- catalogue reads can continue to see the last committed order.
  lock table foreverlink_private.products in exclusive mode;
  select coalesce(jsonb_agg(id order by position,id),'[]'::jsonb) into previous_ids
    from foreverlink_private.products where published and removed_at is null;

  -- A retry after a lost response may already have reached the desired order.
  if previous_ids <> expected_ids and previous_ids <> requested_ids then
    raise exception using errcode='P0001', message='The store has changed. Cancel, refresh records and try again with the latest order.';
  end if;
  -- Each current ID is unique. Equal lengths plus containment require a
  -- permutation, excluding duplicates, missing gifts and unpublished IDs.
  if jsonb_array_length(requested_ids) < 2
    or jsonb_array_length(requested_ids) <> jsonb_array_length(previous_ids)
    or not (requested_ids @> previous_ids) then
    raise exception using errcode='P0001', message='Include each published gift exactly once.';
  end if;
  if previous_ids <> requested_ids then
    update foreverlink_private.products p set position = item.ordinality::integer, updated_at = now()
      from jsonb_array_elements_text(requested_ids) with ordinality as item(id,ordinality)
      where p.id = item.id and p.published and p.removed_at is null and p.position <> item.ordinality;
    insert into foreverlink_private.admin_activity(actor_id,action,target_id,details)
      values (p_actor,'admin.catalog.reorder','store',jsonb_build_object('before',previous_ids,'after',requested_ids));
  end if;
  return jsonb_build_object('products',(
    select jsonb_agg(foreverlink_private.product_projection(p) || jsonb_build_object('position',p.position)
                     order by p.position,p.id)
    from foreverlink_private.products p where p.removed_at is null
  ));
end $$;
revoke all on function foreverlink_private.reorder_catalog(uuid,jsonb) from public,anon,authenticated,service_role;

-- Route through the same live administrator check as draft creation/removal.
do $migration$
declare definition text; original text;
begin
  definition := pg_get_functiondef('public.fl_catalog_lifecycle(text,uuid,jsonb)'::regprocedure);
  original := $old$elsif p_action='admin.catalog.remove' then$old$;
  if (length(definition)-length(replace(definition,original,'')))/length(original) <> 1 then
    raise exception 'Expected one catalogue removal branch';
  end if;
  execute replace(definition,original,$new$elsif p_action='admin.catalog.reorder' then
   return foreverlink_private.reorder_catalog(p_actor,p_payload);
 elsif p_action='admin.catalog.remove' then$new$);

  definition := pg_get_functiondef('public.fl_production_before_gift_delivery(text,uuid,jsonb)'::regprocedure);
  original := $old$p_action in ('admin.catalog.create','admin.catalog.remove')$old$;
  if (length(definition)-length(replace(definition,original,'')))/length(original) <> 1 then
    raise exception 'Expected one catalogue lifecycle dispatch';
  end if;
  execute replace(definition,original,$new$p_action in ('admin.catalog.create','admin.catalog.remove','admin.catalog.reorder')$new$);
end $migration$;
