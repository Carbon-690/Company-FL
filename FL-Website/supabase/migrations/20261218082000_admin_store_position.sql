-- The existing Admin API accepts position on save. Return it in the
-- dashboard and save response without exposing it in catalog.list.
do $$
declare
 definition text;
 original text;
begin
 definition:=pg_get_functiondef('public.fl_backend(text,uuid,jsonb)'::regprocedure);
 original:='jsonb_agg(foreverlink_private.product_projection(p) order by p.position)';
 if (length(definition)-length(replace(definition,original,'')))/length(original)<>1 then
  raise exception 'Expected one Admin catalogue listing';
 end if;
 execute replace(definition,original,$new$jsonb_agg(foreverlink_private.product_projection(p) || jsonb_build_object('position',p.position) order by p.position,p.id)$new$);

 definition:=pg_get_functiondef('public.fl_community(text,uuid,jsonb)'::regprocedure);
 original:=$old$jsonb_build_object('product',foreverlink_private.product_projection(v_product))$old$;
 if (length(definition)-length(replace(definition,original,'')))/length(original)<>1 then
  raise exception 'Expected one Admin product update';
 end if;
 execute replace(definition,original,$new$jsonb_build_object('product',foreverlink_private.product_projection(v_product) || jsonb_build_object('position',v_product.position))$new$);
end $$;
