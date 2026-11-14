-- One optional editorial label; this field does not change pricing or popularity.
alter table foreverlink_private.products add column catalog_label text
 check (catalog_label in ('Trending','Most popular','New','Featured','Free'));
comment on column foreverlink_private.products.catalog_label is 'Optional administrator-selected catalogue label, independent of price or usage.';
update foreverlink_private.products set catalog_label='Free' where id in ('xxx3','xxx4','xxx5');

create or replace function foreverlink_private.product_projection(p foreverlink_private.products) returns jsonb
language sql stable set search_path='' as $$
 select jsonb_build_object('id',p.id,'slug',p.slug,'title',p.title,'kind',p.kind,'price_minor',p.price_minor,'currency',p.currency,'published',p.published,
 'template_key',p.template_key,'template_version',p.template_version,'tagline',p.tagline,'head_description',p.head_description,'sub_description',p.sub_description,
 'personalization_description',p.personalization_description,'image_url',p.image_url,'image_alt',p.image_alt,'demo_url',p.demo_url,
 'feature_badges',p.feature_badges,'search_keywords',p.search_keywords,'categories',p.categories,'detail_steps',p.detail_steps,'catalog_label',p.catalog_label,
 'hosting_months',p.hosting_months,'hosting_value',case when p.kind='free' then 24 else p.hosting_months end,'hosting_unit',case when p.kind='free' then 'hours' else 'months' end)
$$;

-- Extend the existing verified administrator path without replacing other actions.
do $migration$
declare definition text; old_text text;
begin
 definition:=pg_get_functiondef('public.fl_community(text,uuid,jsonb)'::regprocedure);
 old_text:=$old$elsif p_action='admin.catalog.update' then$old$;
 if (length(definition)-length(replace(definition,old_text,'')))/length(old_text)<>1 then raise exception 'Expected one catalogue update branch.'; end if;
 definition:=replace(definition,old_text,$new$elsif p_action='admin.catalog.update' then
   if p_payload?'catalog_label' and p_payload->'catalog_label'<>'null'::jsonb and
      (jsonb_typeof(p_payload->'catalog_label')<>'string' or p_payload->>'catalog_label' not in ('Trending','Most popular','New','Featured','Free')) then
     raise exception using errcode='P0001',message='Choose a valid catalogue label or no label.';
   end if;$new$);
 old_text:=$old$'currency','published','position']<>'{}'::jsonb$old$;
 if (length(definition)-length(replace(definition,old_text,'')))/length(old_text)<>1 then raise exception 'Expected one catalogue field allowlist.'; end if;
 definition:=replace(definition,old_text,$new$'currency','published','position','catalog_label']<>'{}'::jsonb$new$);
 old_text:=$old$detail_steps=case when p_payload?'detail_steps' then p_payload->'detail_steps' else detail_steps end,updated_at=now()$old$;
 if (length(definition)-length(replace(definition,old_text,'')))/length(old_text)<>1 then raise exception 'Expected one catalogue metadata update.'; end if;
 definition:=replace(definition,old_text,$new$detail_steps=case when p_payload?'detail_steps' then p_payload->'detail_steps' else detail_steps end,
    catalog_label=case when p_payload?'catalog_label' then p_payload->>'catalog_label' else catalog_label end,updated_at=now()$new$);
 execute definition;
end;
$migration$;
