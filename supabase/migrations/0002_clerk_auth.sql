-- Switch from Supabase Auth to Clerk.
--
-- Supabase verifies Clerk session tokens through third-party auth
-- (Supabase → Authentication → Sign In / Providers → Third-Party Auth → Clerk).
-- Clerk user ids are text (user_…), so ownership columns become text and
-- row-level security compares them with the token's `sub` claim.
--
-- Existing rows keep their old Supabase user id (as text) until they are
-- reassigned to a Clerk user id, so nothing is lost by running this.

-- ---------------------------------------------------------------------------
-- Supabase Auth hooks are no longer used
-- ---------------------------------------------------------------------------
drop trigger if exists on_auth_user_created on auth.users;
drop function if exists public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Policies reference the old uuid columns: drop them before changing types
-- ---------------------------------------------------------------------------
drop policy if exists "Users can view their own profile" on public.users;
drop policy if exists "Users can insert their own profile" on public.users;
drop policy if exists "Users can update their own profile" on public.users;
drop policy if exists "Users can view their own drafts" on public.drafts;
drop policy if exists "Users can create their own drafts" on public.drafts;
drop policy if exists "Users can update their own drafts" on public.drafts;
drop policy if exists "Users can delete their own drafts" on public.drafts;
drop policy if exists "Users can view their own published posts" on public.published_posts;
drop policy if exists "Users can record their own published posts" on public.published_posts;

-- ---------------------------------------------------------------------------
-- Ownership columns: uuid → text, no foreign key to auth.users
-- ---------------------------------------------------------------------------
alter table public.users drop constraint if exists users_id_fkey;
alter table public.users alter column id type text using id::text;
alter table public.users alter column id set default (auth.jwt() ->> 'sub');

alter table public.drafts drop constraint if exists drafts_user_id_fkey;
alter table public.drafts alter column user_id type text using user_id::text;
alter table public.drafts alter column user_id set default (auth.jwt() ->> 'sub');

alter table public.published_posts drop constraint if exists published_posts_user_id_fkey;
alter table public.published_posts alter column user_id type text using user_id::text;
alter table public.published_posts alter column user_id set default (auth.jwt() ->> 'sub');

-- ---------------------------------------------------------------------------
-- LinkedIn tokens now live in Clerk (the user's LinkedIn sign-in connection)
-- ---------------------------------------------------------------------------
drop table if exists public.linkedin_accounts;

-- ---------------------------------------------------------------------------
-- Row-level security on the Clerk user id
-- ---------------------------------------------------------------------------
create policy "Users can view their own profile"
  on public.users for select to authenticated
  using ((select auth.jwt() ->> 'sub') = id);

create policy "Users can insert their own profile"
  on public.users for insert to authenticated
  with check ((select auth.jwt() ->> 'sub') = id);

create policy "Users can update their own profile"
  on public.users for update to authenticated
  using ((select auth.jwt() ->> 'sub') = id)
  with check ((select auth.jwt() ->> 'sub') = id);

create policy "Users can view their own drafts"
  on public.drafts for select to authenticated
  using ((select auth.jwt() ->> 'sub') = user_id);

create policy "Users can create their own drafts"
  on public.drafts for insert to authenticated
  with check ((select auth.jwt() ->> 'sub') = user_id);

create policy "Users can update their own drafts"
  on public.drafts for update to authenticated
  using ((select auth.jwt() ->> 'sub') = user_id)
  with check ((select auth.jwt() ->> 'sub') = user_id);

create policy "Users can delete their own drafts"
  on public.drafts for delete to authenticated
  using ((select auth.jwt() ->> 'sub') = user_id);

create policy "Users can view their own published posts"
  on public.published_posts for select to authenticated
  using ((select auth.jwt() ->> 'sub') = user_id);

create policy "Users can record their own published posts"
  on public.published_posts for insert to authenticated
  with check ((select auth.jwt() ->> 'sub') = user_id);
