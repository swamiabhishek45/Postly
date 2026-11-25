-- Carousel slides made from a draft (themes, slide text, signature settings).
-- Stored as JSON on the draft; the PDF itself is generated in the browser on export.
alter table public.drafts add column if not exists carousel jsonb;
