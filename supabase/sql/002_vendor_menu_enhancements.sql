-- Vendor menu enhancements for structured category and food options.
-- Run this after 001_init_schema.sql.

alter table public.menu_items
add column if not exists food_options text[] not null default '{}'::text[];

-- Normalize old category values.
update public.menu_items
set category = lower(trim(category))
where category is not null;

-- Map legacy/free-form categories to the new canonical set.
update public.menu_items
set category = 'lunch'
where category is not null
  and category not in ('breakfast', 'lunch', 'supper');

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'menu_items_category_allowed'
  ) then
    alter table public.menu_items
      add constraint menu_items_category_allowed
      check (category is null or category in ('breakfast', 'lunch', 'supper'));
  end if;
end $$;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'menu_items_food_options_nonempty'
  ) then
    alter table public.menu_items
      add constraint menu_items_food_options_nonempty
      check (array_position(food_options, '') is null);
  end if;
end $$;

create index if not exists idx_menu_items_category on public.menu_items(category);
