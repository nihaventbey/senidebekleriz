-- 034_guest_author_promotion.sql
-- Supports promoting one-off (guest / profileless) column authors into permanent
-- public.authors records (or linking them to an existing author) atomically.
-- Idempotent: safe to re-run via scripts/apply-migrations.ts.

BEGIN;

CREATE INDEX IF NOT EXISTS idx_editorial_columns_guest_author_norm
  ON public.editorial_columns (lower(btrim(guest_author_name)))
  WHERE author_id IS NULL AND guest_author_name IS NOT NULL;

CREATE OR REPLACE FUNCTION public.promote_guest_author_to_permanent(
  p_guest_name TEXT,
  p_target_author_id UUID DEFAULT NULL,
  p_column_ids UUID[] DEFAULT NULL,
  p_name TEXT DEFAULT NULL,
  p_slug TEXT DEFAULT NULL,
  p_role_title TEXT DEFAULT 'Kültür & Sanat Yazarı',
  p_bio TEXT DEFAULT NULL,
  p_avatar_url TEXT DEFAULT NULL,
  p_specialty TEXT DEFAULT NULL,
  p_website_url TEXT DEFAULT NULL,
  p_instagram_handle TEXT DEFAULT NULL,
  p_x_handle TEXT DEFAULT NULL,
  p_is_active BOOLEAN DEFAULT TRUE,
  p_show_in_directory BOOLEAN DEFAULT TRUE,
  p_sort_order INTEGER DEFAULT 0
)
RETURNS TABLE (
  author_id UUID,
  author_slug TEXT,
  updated_column_count INTEGER,
  updated_column_slugs TEXT[]
)
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_author_id UUID;
  v_author_slug TEXT;
  v_updated_slugs TEXT[];
  v_updated_count INTEGER := 0;
  v_clean_guest_name TEXT := NULLIF(btrim(COALESCE(p_guest_name, '')), '');
  v_clean_name TEXT := NULLIF(btrim(COALESCE(p_name, '')), '');
  v_clean_slug TEXT := NULLIF(btrim(COALESCE(p_slug, '')), '');
  v_clean_role TEXT := COALESCE(NULLIF(btrim(COALESCE(p_role_title, '')), ''), 'Kültür & Sanat Yazarı');
BEGIN
  IF p_target_author_id IS NULL THEN
    IF v_clean_name IS NULL OR v_clean_slug IS NULL THEN
      RAISE EXCEPTION 'Yeni kalıcı yazar için ad ve slug zorunludur.';
    END IF;

    INSERT INTO public.authors (
      name,
      slug,
      role_title,
      bio,
      avatar_url,
      specialty,
      website_url,
      instagram_handle,
      x_handle,
      is_active,
      show_in_directory,
      sort_order,
      updated_at
    )
    VALUES (
      v_clean_name,
      v_clean_slug,
      v_clean_role,
      NULLIF(btrim(COALESCE(p_bio, '')), ''),
      NULLIF(btrim(COALESCE(p_avatar_url, '')), ''),
      NULLIF(btrim(COALESCE(p_specialty, '')), ''),
      NULLIF(btrim(COALESCE(p_website_url, '')), ''),
      NULLIF(btrim(COALESCE(p_instagram_handle, '')), ''),
      NULLIF(btrim(COALESCE(p_x_handle, '')), ''),
      COALESCE(p_is_active, TRUE),
      COALESCE(p_show_in_directory, TRUE),
      COALESCE(p_sort_order, 0),
      NOW()
    )
    RETURNING id, slug INTO v_author_id, v_author_slug;
  ELSE
    SELECT a.id, a.slug
      INTO v_author_id, v_author_slug
      FROM public.authors a
     WHERE a.id = p_target_author_id;

    IF v_author_id IS NULL THEN
      RAISE EXCEPTION 'Hedef yazar kaydı bulunamadı.';
    END IF;
  END IF;

  IF p_column_ids IS NULL AND v_clean_guest_name IS NULL THEN
    RAISE EXCEPTION 'Eşleştirilecek profilsiz yazar adı veya yazı kimliği belirtilmelidir.';
  END IF;

  WITH updated AS (
    UPDATE public.editorial_columns ec
       SET author_id = v_author_id,
           guest_author_name = NULL,
           guest_author_role = NULL,
           guest_author_bio = NULL,
           updated_at = NOW()
     WHERE ec.author_id IS NULL
       AND (
         (p_column_ids IS NOT NULL AND ec.id = ANY(p_column_ids))
         OR (
           p_column_ids IS NULL
           AND ec.guest_author_name IS NOT NULL
           AND lower(btrim(ec.guest_author_name)) = lower(v_clean_guest_name)
         )
       )
    RETURNING ec.slug
  )
  SELECT COALESCE(array_agg(u.slug), ARRAY[]::TEXT[]), COUNT(*)::INTEGER
    INTO v_updated_slugs, v_updated_count
    FROM updated u;

  RETURN QUERY
  SELECT v_author_id, v_author_slug, v_updated_count, v_updated_slugs;
END;
$$;

REVOKE ALL ON FUNCTION public.promote_guest_author_to_permanent(
  TEXT, UUID, UUID[], TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, BOOLEAN, BOOLEAN, INTEGER
) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.promote_guest_author_to_permanent(
  TEXT, UUID, UUID[], TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, BOOLEAN, BOOLEAN, INTEGER
) TO service_role;

COMMIT;
