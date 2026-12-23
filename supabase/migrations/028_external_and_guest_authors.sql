-- 028_external_and_guest_authors.sql
-- Support non-masthead / non-directory external writers cleanly without
-- presenting any "Konuk Yazar" badge to readers:
-- 1. `authors.show_in_directory`: controls visibility in /kose author strip and news rotation
-- 2. `editorial_columns.guest_author_*`: optional one-off author details without creating an authors row

ALTER TABLE public.authors
  ADD COLUMN IF NOT EXISTS show_in_directory BOOLEAN NOT NULL DEFAULT TRUE;

CREATE INDEX IF NOT EXISTS idx_authors_active_directory
  ON public.authors (is_active, show_in_directory, sort_order ASC)
  WHERE is_active = TRUE AND show_in_directory = TRUE;

ALTER TABLE public.editorial_columns
  ADD COLUMN IF NOT EXISTS guest_author_name TEXT,
  ADD COLUMN IF NOT EXISTS guest_author_role TEXT,
  ADD COLUMN IF NOT EXISTS guest_author_bio TEXT;
