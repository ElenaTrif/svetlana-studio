-- Svetlana Studio — mini-admin (services/prices, gallery, reviews, announcement)
-- Run once in the Supabase SQL Editor of a NEW, separate Supabase project.
-- Safe to re-run: tables/policies use IF NOT EXISTS / DROP IF EXISTS and the
-- seed uses fixed ids with ON CONFLICT DO NOTHING.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------- tables
create table if not exists public.admin_users (
  email text primary key check (email = lower(email) and position('@' in email) > 1),
  created_at timestamptz not null default now()
);

create table if not exists public.service_categories (
  id uuid primary key default gen_random_uuid(),
  title_fr text not null,
  sort_order int not null default 0,
  is_visible boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.services (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.service_categories(id) on delete cascade,
  title_fr text not null,
  price_eur numeric(10,2) not null check (price_eur >= 0),
  duration_min int check (duration_min is null or duration_min > 0),
  note_fr text,
  sort_order int not null default 0,
  is_visible boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.gallery_photos (
  id uuid primary key default gen_random_uuid(),
  image_url text not null,
  storage_path text,
  alt_fr text not null default '',
  sort_order int not null default 0,
  is_visible boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  author text not null,
  rating int not null default 5 check (rating between 1 and 5),
  text_fr text not null,
  source text,
  sort_order int not null default 0,
  is_visible boolean not null default true,
  created_at timestamptz not null default now()
);

-- Exactly one row (id = 1): the optional promo / announcement block.
create table if not exists public.announcement (
  id int primary key check (id = 1),
  is_enabled boolean not null default false,
  title_fr text not null default '',
  text_fr text not null default '',
  starts_on date,
  ends_on date,
  button_label_fr text not null default '',
  button_url text not null default '',
  updated_at timestamptz not null default now()
);

-- ------------------------------------------------------------- is_admin()
-- True when the signed-in user's email is listed in admin_users.
-- SECURITY DEFINER so the check itself is not blocked by RLS on admin_users.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.admin_users
    where email = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;

grant execute on function public.is_admin() to anon, authenticated;

-- ------------------------------------------------------------------- RLS
alter table public.admin_users enable row level security;
alter table public.service_categories enable row level security;
alter table public.services enable row level security;
alter table public.gallery_photos enable row level security;
alter table public.reviews enable row level security;
alter table public.announcement enable row level security;

-- admin_users: only admins can see or change the list.
drop policy if exists admin_users_admin_all on public.admin_users;
create policy admin_users_admin_all on public.admin_users
  for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Public read of visible rows; admins read and write everything.
drop policy if exists categories_public_read on public.service_categories;
create policy categories_public_read on public.service_categories
  for select to anon, authenticated
  using (is_visible or public.is_admin());
drop policy if exists categories_admin_write on public.service_categories;
create policy categories_admin_write on public.service_categories
  for insert to authenticated with check (public.is_admin());
drop policy if exists categories_admin_update on public.service_categories;
create policy categories_admin_update on public.service_categories
  for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
drop policy if exists categories_admin_delete on public.service_categories;
create policy categories_admin_delete on public.service_categories
  for delete to authenticated using (public.is_admin());

drop policy if exists services_public_read on public.services;
create policy services_public_read on public.services
  for select to anon, authenticated
  using (
    public.is_admin()
    or (
      is_visible
      and exists (
        select 1 from public.service_categories c
        where c.id = services.category_id and c.is_visible
      )
    )
  );
drop policy if exists services_admin_write on public.services;
create policy services_admin_write on public.services
  for insert to authenticated with check (public.is_admin());
drop policy if exists services_admin_update on public.services;
create policy services_admin_update on public.services
  for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
drop policy if exists services_admin_delete on public.services;
create policy services_admin_delete on public.services
  for delete to authenticated using (public.is_admin());

drop policy if exists photos_public_read on public.gallery_photos;
create policy photos_public_read on public.gallery_photos
  for select to anon, authenticated
  using (is_visible or public.is_admin());
drop policy if exists photos_admin_write on public.gallery_photos;
create policy photos_admin_write on public.gallery_photos
  for insert to authenticated with check (public.is_admin());
drop policy if exists photos_admin_update on public.gallery_photos;
create policy photos_admin_update on public.gallery_photos
  for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
drop policy if exists photos_admin_delete on public.gallery_photos;
create policy photos_admin_delete on public.gallery_photos
  for delete to authenticated using (public.is_admin());

drop policy if exists reviews_public_read on public.reviews;
create policy reviews_public_read on public.reviews
  for select to anon, authenticated
  using (is_visible or public.is_admin());
drop policy if exists reviews_admin_write on public.reviews;
create policy reviews_admin_write on public.reviews
  for insert to authenticated with check (public.is_admin());
drop policy if exists reviews_admin_update on public.reviews;
create policy reviews_admin_update on public.reviews
  for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
drop policy if exists reviews_admin_delete on public.reviews;
create policy reviews_admin_delete on public.reviews
  for delete to authenticated using (public.is_admin());

-- Announcement: the public sees it only while enabled and inside its dates;
-- admins always see and edit it.
drop policy if exists announcement_public_read on public.announcement;
create policy announcement_public_read on public.announcement
  for select to anon, authenticated
  using (
    public.is_admin()
    or (
      is_enabled
      and (starts_on is null or starts_on <= current_date)
      and (ends_on is null or ends_on >= current_date)
    )
  );
drop policy if exists announcement_admin_write on public.announcement;
create policy announcement_admin_write on public.announcement
  for insert to authenticated with check (public.is_admin());
drop policy if exists announcement_admin_update on public.announcement;
create policy announcement_admin_update on public.announcement
  for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
drop policy if exists announcement_admin_delete on public.announcement;
create policy announcement_admin_delete on public.announcement
  for delete to authenticated using (public.is_admin());

-- ---------------------------------------------------------- storage bucket
insert into storage.buckets (id, name, public)
values ('gallery', 'gallery', true)
on conflict (id) do nothing;

drop policy if exists gallery_public_read on storage.objects;
create policy gallery_public_read on storage.objects
  for select to anon, authenticated
  using (bucket_id = 'gallery');

drop policy if exists gallery_admin_insert on storage.objects;
create policy gallery_admin_insert on storage.objects
  for insert to authenticated
  with check (bucket_id = 'gallery' and public.is_admin());

drop policy if exists gallery_admin_update on storage.objects;
create policy gallery_admin_update on storage.objects
  for update to authenticated
  using (bucket_id = 'gallery' and public.is_admin())
  with check (bucket_id = 'gallery' and public.is_admin());

drop policy if exists gallery_admin_delete on storage.objects;
create policy gallery_admin_delete on storage.objects
  for delete to authenticated
  using (bucket_id = 'gallery' and public.is_admin());

-- ------------------------------------------------------------------ grants
-- Table-level privileges for the Data API roles. Without these GRANTs the
-- API returns "permission denied for table ..." even though RLS policies
-- exist: GRANT decides whether a role may touch the table at all, and the
-- RLS policies above then restrict which rows it can see or change
-- (public reads of visible rows only, writes only for is_admin()).
grant usage on schema public to anon, authenticated;
grant select on public.service_categories, public.services, public.gallery_photos, public.reviews, public.announcement to anon, authenticated;
grant insert, update, delete on public.service_categories, public.services, public.gallery_photos, public.reviews, public.announcement to authenticated;
grant select, insert, update, delete on public.admin_users to authenticated;

-- The site and the admin only ever need SELECT/INSERT/UPDATE/DELETE under
-- RLS. Revoke the extra privileges Supabase pre-grants on new tables so the
-- API roles cannot create references/triggers or truncate these tables.
revoke references, trigger, truncate on public.service_categories, public.services, public.gallery_photos, public.reviews, public.announcement, public.admin_users from anon, authenticated;

-- ------------------------------------------------------------------- seed
-- Current site content, copied 1-to-1 from the code (2026-12-29).
insert into public.service_categories (id, title_fr, sort_order) values
  ('00000000-0000-4000-8000-000000000101', 'POSES COMPLÈTES', 10),
  ('00000000-0000-4000-8000-000000000102', 'REMPLISSAGES CLASSIQUE', 20),
  ('00000000-0000-4000-8000-000000000103', 'REMPLISSAGES MIXTE', 30),
  ('00000000-0000-4000-8000-000000000104', 'REMPLISSAGES VOLUME RUSSE', 40),
  ('00000000-0000-4000-8000-000000000105', 'SOURCILS', 50),
  ('00000000-0000-4000-8000-000000000106', 'AUTRES PRESTATIONS', 60)
on conflict (id) do nothing;

insert into public.services (id, category_id, title_fr, price_eur, duration_min, sort_order) values
  ('00000000-0000-4000-8000-000000000201', '00000000-0000-4000-8000-000000000101', 'Classique 1D', 45, 120, 10),
  ('00000000-0000-4000-8000-000000000202', '00000000-0000-4000-8000-000000000101', 'Pose mixte', 50, 120, 20),
  ('00000000-0000-4000-8000-000000000203', '00000000-0000-4000-8000-000000000101', 'Effet mouillé', 50, 120, 30),
  ('00000000-0000-4000-8000-000000000204', '00000000-0000-4000-8000-000000000101', 'Volume russe (3D à 5D)', 60, 120, 40),
  ('00000000-0000-4000-8000-000000000205', '00000000-0000-4000-8000-000000000102', '2 semaines', 25, 60, 10),
  ('00000000-0000-4000-8000-000000000206', '00000000-0000-4000-8000-000000000102', '3 semaines', 35, 90, 20),
  ('00000000-0000-4000-8000-000000000207', '00000000-0000-4000-8000-000000000103', '2 semaines', 30, 90, 10),
  ('00000000-0000-4000-8000-000000000208', '00000000-0000-4000-8000-000000000103', '3 semaines', 40, 90, 20),
  ('00000000-0000-4000-8000-000000000209', '00000000-0000-4000-8000-000000000104', '2 semaines', 35, 90, 10),
  ('00000000-0000-4000-8000-000000000210', '00000000-0000-4000-8000-000000000104', '3 semaines', 45, 120, 20),
  ('00000000-0000-4000-8000-000000000211', '00000000-0000-4000-8000-000000000105', 'Mise en forme + teinture au henné', 30, 60, 10),
  ('00000000-0000-4000-8000-000000000212', '00000000-0000-4000-8000-000000000106', 'Dépose des extensions de cils', 10, 30, 10),
  ('00000000-0000-4000-8000-000000000213', '00000000-0000-4000-8000-000000000106', 'Ajout de cils colorés ou de strass', 10, 20, 20)
on conflict (id) do nothing;

insert into public.gallery_photos (id, image_url, alt_fr, sort_order) values
  ('00000000-0000-4000-8000-000000000301', '/photo1.jpg', 'Photo 1', 10),
  ('00000000-0000-4000-8000-000000000302', '/photo2.jpg', 'Photo 2', 20),
  ('00000000-0000-4000-8000-000000000303', '/photo3.jpg', 'Photo 3', 30),
  ('00000000-0000-4000-8000-000000000304', '/photo4.jpg', 'Photo 4', 40),
  ('00000000-0000-4000-8000-000000000305', '/photo5.jpg', 'Photo 5', 50),
  ('00000000-0000-4000-8000-000000000306', '/photo6.jpg', 'Photo 6', 60),
  ('00000000-0000-4000-8000-000000000307', '/photo7.jpg', 'Photo 7', 70),
  ('00000000-0000-4000-8000-000000000308', '/photo8.jpg', 'Photo 8', 80),
  ('00000000-0000-4000-8000-000000000309', '/photo9.webp', 'Photo 9', 90),
  ('00000000-0000-4000-8000-000000000310', '/photo10.webp', 'Photo 10', 100),
  ('00000000-0000-4000-8000-000000000311', '/photo11.webp', 'Photo 11', 110),
  ('00000000-0000-4000-8000-000000000312', '/photo12.webp', 'Photo 12', 120),
  ('00000000-0000-4000-8000-000000000313', '/photo14.webp', 'Photo 13', 130),
  ('00000000-0000-4000-8000-000000000314', '/photo15.webp', 'Photo 14', 140),
  ('00000000-0000-4000-8000-000000000315', '/photo16.webp', 'Photo 15', 150),
  ('00000000-0000-4000-8000-000000000316', '/photo17.webp', 'Photo 16', 160),
  ('00000000-0000-4000-8000-000000000317', '/photo18.webp', 'Photo 17', 170),
  ('00000000-0000-4000-8000-000000000318', '/photo19.webp', 'Photo 18', 180),
  ('00000000-0000-4000-8000-000000000319', '/photo20.webp', 'Photo 19', 190),
  ('00000000-0000-4000-8000-000000000320', '/photo21.webp', 'Photo 20', 200),
  ('00000000-0000-4000-8000-000000000321', '/photo22.webp', 'Photo 21', 210),
  ('00000000-0000-4000-8000-000000000322', '/photo23.webp', 'Photo 22', 220),
  ('00000000-0000-4000-8000-000000000323', '/photo24.webp', 'Photo 23', 230),
  ('00000000-0000-4000-8000-000000000324', '/photo25.webp', 'Photo 24', 240),
  ('00000000-0000-4000-8000-000000000325', '/photo26.webp', 'Photo 25', 250),
  ('00000000-0000-4000-8000-000000000326', '/photo27.webp', 'Photo 26', 260),
  ('00000000-0000-4000-8000-000000000327', '/photo28.webp', 'Photo 27', 270),
  ('00000000-0000-4000-8000-000000000328', '/photo29.webp', 'Photo 28', 280),
  ('00000000-0000-4000-8000-000000000329', '/photo30.webp', 'Photo 29', 290)
on conflict (id) do nothing;

insert into public.reviews (id, author, rating, text_fr, sort_order) values
  ('00000000-0000-4000-8000-000000000401', 'Laura', 5,
   'Un excellent travail, à l''écoute et et un calme très apprécié. Un pure bonheur ! J’adore mes nouveaux cils ! Vous pouvez y aller les yeux fermés 😁', 10),
  ('00000000-0000-4000-8000-000000000402', 'Claverie E.', 5,
   'Pose cil à cil est une merveille, agrandit le regard et met en valeur les yeux ! Bravo Svetlana et merci pour vos conseils et votre professionnalisme.', 20),
  ('00000000-0000-4000-8000-000000000403', 'Robert M.', 5,
   'L’accueil de Svetlana vous met de suite en confiance. Très à l’écoute, son travail est très professionnel ! D ouceur et minutie ! Vivement mon prochain rendez-vous 😊', 30),
  ('00000000-0000-4000-8000-000000000404', 'Robert M.', 5,
   'Très satisfaite de mes extensions de cils. Svetlana est vraiment très minutieuse et très douce. J’admire son travail effectué avec passion !', 40),
  ('00000000-0000-4000-8000-000000000405', 'Tatiana P.', 5,
   'Un immense merci à cette merveilleuse professionnelle des cils ! Son travail est précis, soigné et réalisé avec beaucoup d’attention aux détails. Je recommande à 100 % ! 💖', 50),
  ('00000000-0000-4000-8000-000000000406', 'Robert M.', 5,
   'A nouveau une séance très agréable, au calme avec Svetlana qui s’est très bien occupée de mes cils. Merci 🙏 beaucoup. Je recommande en toute confiance !', 60)
on conflict (id) do nothing;

insert into public.announcement (id, is_enabled)
values (1, false)
on conflict (id) do nothing;

-- ------------------------------------------------------------- admin users
-- After creating the Auth users (Authentication -> Users), add their emails:
--   insert into public.admin_users (email) values
--     ('email-svety@example.com'),
--     ('email-eleny@example.com')
--   on conflict (email) do nothing;
