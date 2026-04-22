-- Server-side cart persistence per student.
-- Run this after 001, 002, 003, and 004 migrations.

create table if not exists public.cart_items (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles(id) on delete cascade,
  vendor_id uuid not null references public.vendor_profiles(id) on delete cascade,
  menu_item_id uuid not null references public.menu_items(id) on delete cascade,
  quantity integer not null,
  selected_food_options text[] not null default '{}'::text[],
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint cart_item_quantity_positive check (quantity > 0),
  constraint cart_items_selected_food_options_nonempty check (array_position(selected_food_options, '') is null)
);

create index if not exists idx_cart_items_student_id on public.cart_items(student_id);
create index if not exists idx_cart_items_vendor_id on public.cart_items(vendor_id);
create index if not exists idx_cart_items_menu_item_id on public.cart_items(menu_item_id);

create trigger trg_cart_items_updated_at
before update on public.cart_items
for each row
execute function public.handle_updated_at();

alter table public.cart_items enable row level security;

create policy cart_items_manage_own_or_admin
on public.cart_items
for all
to authenticated
using (student_id = auth.uid() or public.user_is_admin())
with check (student_id = auth.uid() or public.user_is_admin());
