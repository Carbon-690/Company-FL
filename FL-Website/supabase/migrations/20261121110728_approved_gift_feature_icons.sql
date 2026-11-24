create or replace function foreverlink_private.valid_product_badges(value jsonb) returns boolean
language plpgsql immutable set search_path='' as $$
declare item jsonb;
begin
  if jsonb_typeof(value) is distinct from 'array' or jsonb_array_length(value)>12 then return false; end if;
  for item in select * from jsonb_array_elements(value) loop
    if jsonb_typeof(item) is distinct from 'object' or item-array['label','icon']<>'{}'::jsonb
      or jsonb_typeof(item->'label') is distinct from 'string' or char_length(btrim(item->>'label')) not between 1 and 40
      or jsonb_typeof(item->'icon') is distinct from 'string'
      or item->>'icon' not in ('Love','Timeline','Photos','Letter','Reveal','Music','Words','Interactive','Playful','Gift',
        'Note','Proposal','Animation','Story','SpecialDates','Premium') then return false; end if;
  end loop;
  return true;
end;
$$;

update foreverlink_private.products as product
set feature_badges = approved.badges::jsonb
from (values
  ('melody-secret', 'melody-secret',
    '[{"label":"Music","icon":"Music"},{"label":"Note","icon":"Note"},{"label":"Reveal","icon":"Reveal"},{"label":"Proposal","icon":"Proposal"}]'),
  ('valentine-edition', 'valentine-edition',
    '[{"label":"Timeline","icon":"Timeline"},{"label":"Photos","icon":"Photos"},{"label":"Letter","icon":"Letter"},{"label":"Proposal","icon":"Proposal"}]'),
  ('warm-of-kiss', 'warm-of-kiss',
    '[{"label":"Interactive","icon":"Interactive"},{"label":"Photos","icon":"Photos"},{"label":"Animation","icon":"Animation"}]'),
  ('hold-me-close', 'hold-me-close',
    '[{"label":"Playful","icon":"Playful"},{"label":"Photos","icon":"Photos"},{"label":"Animation","icon":"Animation"}]'),
  ('promises-i-made', 'promises-i-made',
    '[{"label":"Playful","icon":"Playful"},{"label":"Interactive","icon":"Interactive"},{"label":"Note","icon":"Note"},{"label":"Photos","icon":"Photos"}]'),
  ('constellation-love', 'night-sky-love',
    '[{"label":"Story","icon":"Story"},{"label":"Special dates","icon":"SpecialDates"},{"label":"Premium","icon":"Premium"}]')
) as approved(slug, template_key, badges)
where product.slug = approved.slug
  and product.template_key = approved.template_key
  and product.removed_at is null
  and product.feature_badges is distinct from approved.badges::jsonb;
