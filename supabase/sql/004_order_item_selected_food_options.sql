-- Persist selected food options per order item.
-- Run this after 001, 002, and 003 migrations.

alter table public.order_items
add column if not exists selected_food_options text[] not null default '{}'::text[];

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'order_items_selected_food_options_nonempty'
  ) then
    alter table public.order_items
      add constraint order_items_selected_food_options_nonempty
      check (array_position(selected_food_options, '') is null);
  end if;
end $$;
