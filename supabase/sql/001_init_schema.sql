-- Zetu initial Supabase schema
-- Run this in Supabase SQL editor.

create extension if not exists pgcrypto;

create type public.app_role as enum ('student', 'vendor', 'rider', 'admin');
create type public.order_status as enum (
  'pending',
  'preparing',
  'ready',
  'picked_up',
  'in_transit',
  'delivered',
  'cancelled'
);
create type public.payment_status as enum ('unpaid', 'paid', 'refunded');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role public.app_role not null default 'student',
  full_name text,
  phone text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.vendor_profiles (
  id uuid primary key references public.profiles(id) on delete cascade,
  business_name text not null,
  email text,
  phone text,
  address text,
  status text not null default 'active',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.rider_profiles (
  id uuid primary key references public.profiles(id) on delete cascade,
  display_name text not null,
  vehicle_type text,
  status text not null default 'offline',
  rating numeric(3,2) not null default 5.00,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint rider_rating_range check (rating >= 0 and rating <= 5)
);

create table public.menu_items (
  id uuid primary key default gen_random_uuid(),
  vendor_id uuid not null references public.vendor_profiles(id) on delete cascade,
  name text not null,
  description text,
  category text,
  image_url text,
  price numeric(10,2) not null,
  available boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint menu_item_price_positive check (price >= 0)
);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles(id),
  vendor_id uuid not null references public.vendor_profiles(id),
  rider_id uuid references public.rider_profiles(id),
  status public.order_status not null default 'pending',
  payment_status public.payment_status not null default 'unpaid',
  subtotal numeric(10,2) not null default 0,
  delivery_fee numeric(10,2) not null default 0,
  total numeric(10,2) not null default 0,
  delivery_address text,
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint order_subtotal_positive check (subtotal >= 0),
  constraint order_delivery_fee_positive check (delivery_fee >= 0),
  constraint order_total_positive check (total >= 0)
);

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  menu_item_id uuid not null references public.menu_items(id),
  quantity integer not null,
  unit_price numeric(10,2) not null,
  total_price numeric(10,2) generated always as (quantity * unit_price) stored,
  created_at timestamptz not null default now(),
  constraint order_item_quantity_positive check (quantity > 0),
  constraint order_item_unit_price_positive check (unit_price >= 0)
);

create table public.delivery_events (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  rider_id uuid references public.rider_profiles(id),
  event text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null,
  subject text not null,
  message text not null,
  created_at timestamptz not null default now()
);

create or replace function public.handle_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger trg_profiles_updated_at
before update on public.profiles
for each row
execute function public.handle_updated_at();

create trigger trg_vendor_profiles_updated_at
before update on public.vendor_profiles
for each row
execute function public.handle_updated_at();

create trigger trg_rider_profiles_updated_at
before update on public.rider_profiles
for each row
execute function public.handle_updated_at();

create trigger trg_menu_items_updated_at
before update on public.menu_items
for each row
execute function public.handle_updated_at();

create trigger trg_orders_updated_at
before update on public.orders
for each row
execute function public.handle_updated_at();

create index idx_profiles_role on public.profiles(role);
create index idx_vendor_profiles_status on public.vendor_profiles(status);
create index idx_rider_profiles_status on public.rider_profiles(status);
create index idx_menu_items_vendor_id on public.menu_items(vendor_id);
create index idx_orders_student_id on public.orders(student_id);
create index idx_orders_vendor_id on public.orders(vendor_id);
create index idx_orders_rider_id on public.orders(rider_id);
create index idx_orders_status on public.orders(status);
create index idx_orders_created_at on public.orders(created_at desc);
create index idx_order_items_order_id on public.order_items(order_id);
create index idx_delivery_events_order_id on public.delivery_events(order_id);

create or replace function public.user_is_admin()
returns boolean
language sql
stable
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = auth.uid() and p.role = 'admin'
  );
$$;

alter table public.profiles enable row level security;
alter table public.vendor_profiles enable row level security;
alter table public.rider_profiles enable row level security;
alter table public.menu_items enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.delivery_events enable row level security;
alter table public.contact_messages enable row level security;

create policy profiles_select_own_or_admin
on public.profiles
for select
using (id = auth.uid() or public.user_is_admin());

create policy profiles_update_own_or_admin
on public.profiles
for update
using (id = auth.uid() or public.user_is_admin());

create policy vendor_profiles_select_all_authenticated
on public.vendor_profiles
for select
to authenticated
using (true);

create policy vendor_profiles_manage_own_or_admin
on public.vendor_profiles
for all
to authenticated
using (id = auth.uid() or public.user_is_admin())
with check (id = auth.uid() or public.user_is_admin());

create policy rider_profiles_select_all_authenticated
on public.rider_profiles
for select
to authenticated
using (true);

create policy rider_profiles_manage_own_or_admin
on public.rider_profiles
for all
to authenticated
using (id = auth.uid() or public.user_is_admin())
with check (id = auth.uid() or public.user_is_admin());

create policy menu_items_select_all
on public.menu_items
for select
using (true);

create policy menu_items_manage_by_vendor_or_admin
on public.menu_items
for all
to authenticated
using (vendor_id = auth.uid() or public.user_is_admin())
with check (vendor_id = auth.uid() or public.user_is_admin());

create policy orders_insert_by_students
on public.orders
for insert
to authenticated
with check (student_id = auth.uid() or public.user_is_admin());

create policy orders_select_by_participant
on public.orders
for select
to authenticated
using (
  student_id = auth.uid()
  or vendor_id = auth.uid()
  or rider_id = auth.uid()
  or public.user_is_admin()
);

create policy orders_update_by_vendor_rider_or_admin
on public.orders
for update
to authenticated
using (
  vendor_id = auth.uid()
  or rider_id = auth.uid()
  or public.user_is_admin()
)
with check (
  vendor_id = auth.uid()
  or rider_id = auth.uid()
  or public.user_is_admin()
);

create policy order_items_select_by_order_participant
on public.order_items
for select
to authenticated
using (
  exists (
    select 1
    from public.orders o
    where o.id = order_items.order_id
      and (
        o.student_id = auth.uid()
        or o.vendor_id = auth.uid()
        or o.rider_id = auth.uid()
        or public.user_is_admin()
      )
  )
);

create policy order_items_insert_by_vendor_or_admin
on public.order_items
for insert
to authenticated
with check (
  exists (
    select 1
    from public.orders o
    where o.id = order_items.order_id
      and (o.vendor_id = auth.uid() or public.user_is_admin())
  )
);

create policy delivery_events_select_by_order_participant
on public.delivery_events
for select
to authenticated
using (
  exists (
    select 1
    from public.orders o
    where o.id = delivery_events.order_id
      and (
        o.student_id = auth.uid()
        or o.vendor_id = auth.uid()
        or o.rider_id = auth.uid()
        or public.user_is_admin()
      )
  )
);

create policy delivery_events_insert_by_rider_vendor_or_admin
on public.delivery_events
for insert
to authenticated
with check (
  exists (
    select 1
    from public.orders o
    where o.id = delivery_events.order_id
      and (
        o.vendor_id = auth.uid()
        or o.rider_id = auth.uid()
        or public.user_is_admin()
      )
  )
);

create policy contact_messages_insert_public
on public.contact_messages
for insert
to anon, authenticated
with check (true);

create policy contact_messages_select_admin
on public.contact_messages
for select
to authenticated
using (public.user_is_admin());
