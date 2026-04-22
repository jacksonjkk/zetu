-- One-time backfill for legacy rows where food options were appended in description.
-- Expected legacy format:
--   <optional free text description>
--   Food options: ugali, rice, chapati

with parsed as (
  select
    id,
    description,
    regexp_replace(description, E'\n?Food options:\\s*.*$', '', 'i') as cleaned_description,
    regexp_replace(description, E'^.*Food options:\\s*', '', 'i') as options_blob
  from public.menu_items
  where description is not null
    and description ~* 'Food options:'
)
update public.menu_items m
set
  description = nullif(trim(parsed.cleaned_description), ''),
  food_options = (
    select coalesce(array_agg(trim(opt)) filter (where trim(opt) <> ''), '{}'::text[])
    from unnest(regexp_split_to_array(parsed.options_blob, ',')) as opt
  )
from parsed
where m.id = parsed.id;
