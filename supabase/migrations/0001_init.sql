-- LinkedIn Content Studio: initial schema
-- Run with `supabase db push` or paste into the Supabase SQL editor.

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- users: profile + writing preferences, one row per auth user
-- ---------------------------------------------------------------------------
create table if not exists public.users (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  name text,
  headline text,
  avatar_url text,
  preferences jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger users_set_updated_at
  before update on public.users
  for each row execute function public.set_updated_at();

-- Create a profile row whenever someone signs up.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.users (id, email, name, avatar_url)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'),
    new.raw_user_meta_data ->> 'avatar_url'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

alter table public.users enable row level security;

create policy "Users can view their own profile"
  on public.users for select to authenticated
  using ((select auth.uid()) = id);

create policy "Users can insert their own profile"
  on public.users for insert to authenticated
  with check ((select auth.uid()) = id);

create policy "Users can update their own profile"
  on public.users for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- ---------------------------------------------------------------------------
-- drafts
-- ---------------------------------------------------------------------------
create table if not exists public.drafts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null default 'Untitled draft',
  event_name text not null default '',
  form_data jsonb not null default '{}'::jsonb,
  generated_variations jsonb not null default '[]'::jsonb,
  central_message text not null default '',
  selected_variation text check (selected_variation in ('professional', 'storytelling', 'casual')),
  final_content text not null default '',
  -- Compressed event photos (data URLs). Kept out of list queries.
  images jsonb not null default '[]'::jsonb,
  image_count integer not null default 0,
  status text not null default 'draft' check (status in ('draft', 'published')),
  generated_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists drafts_user_updated_idx on public.drafts (user_id, updated_at desc);

create trigger drafts_set_updated_at
  before update on public.drafts
  for each row execute function public.set_updated_at();

alter table public.drafts enable row level security;

create policy "Users can view their own drafts"
  on public.drafts for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can create their own drafts"
  on public.drafts for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update their own drafts"
  on public.drafts for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete their own drafts"
  on public.drafts for delete to authenticated
  using ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------------------
-- linkedin_accounts: OAuth tokens. SERVER ONLY.
-- RLS is enabled with no policies, and table privileges are revoked, so the
-- anon/authenticated roles cannot read or write it. Only the service role
-- (used by route handlers) can access it. Tokens are AES-256-GCM encrypted.
-- ---------------------------------------------------------------------------
create table if not exists public.linkedin_accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users (id) on delete cascade,
  linkedin_member_id text not null,
  name text,
  email text,
  picture_url text,
  scope text,
  access_token_encrypted text not null,
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger linkedin_accounts_set_updated_at
  before update on public.linkedin_accounts
  for each row execute function public.set_updated_at();

alter table public.linkedin_accounts enable row level security;
revoke all on table public.linkedin_accounts from anon, authenticated;

-- ---------------------------------------------------------------------------
-- published_posts: publishing history (real and simulated)
-- ---------------------------------------------------------------------------
create table if not exists public.published_posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  draft_id uuid references public.drafts (id) on delete set null,
  linkedin_post_id text,
  post_url text,
  content text not null,
  status text not null check (status in ('published', 'simulated', 'failed')),
  error text,
  published_at timestamptz not null default now()
);

create index if not exists published_posts_user_idx on public.published_posts (user_id, published_at desc);

alter table public.published_posts enable row level security;

create policy "Users can view their own published posts"
  on public.published_posts for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can record their own published posts"
  on public.published_posts for insert to authenticated
  with check ((select auth.uid()) = user_id);
