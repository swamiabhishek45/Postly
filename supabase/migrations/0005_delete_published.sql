-- Let people delete their own publish records (the Published page's Delete).
-- This removes the record from Postly only; the post stays on LinkedIn.
drop policy if exists "Users can delete their own published posts" on public.published_posts;
create policy "Users can delete their own published posts"
  on public.published_posts for delete to authenticated
  using ((select auth.jwt() ->> 'sub') = user_id);
