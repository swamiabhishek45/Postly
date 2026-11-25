-- Scheduled publishing.
--
-- A draft becomes "scheduled" with a `scheduled_at` time. The scheduler (server
-- timer or /api/cron/publish-scheduled) claims due drafts by moving them to
-- "publishing", posts them to LinkedIn, then marks them "published". If posting
-- fails, the draft goes back to "draft" with `schedule_error` set and keeps its
-- `scheduled_at`, so the calendar can show what went wrong and when.

alter table public.drafts drop constraint if exists drafts_status_check;
alter table public.drafts
  add constraint drafts_status_check check (status in ('draft', 'scheduled', 'publishing', 'published'));

alter table public.drafts add column if not exists scheduled_at timestamptz;
alter table public.drafts add column if not exists schedule_error text;
-- When the scheduler claimed the draft; lets it recover drafts stuck in "publishing".
alter table public.drafts add column if not exists publishing_started_at timestamptz;

-- The scheduler's lookup: due drafts across all users.
create index if not exists drafts_due_idx on public.drafts (scheduled_at) where status in ('scheduled', 'publishing');
