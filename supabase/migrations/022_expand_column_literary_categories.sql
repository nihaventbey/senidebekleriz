-- 022_expand_column_literary_categories.sql
-- Expand editorial_columns.category constraint to support poetry, articles, criticism & thoughts
-- ('siir', 'makale', 'elestiri', 'dusunceler') alongside existing categories.

DO $$
DECLARE
  c_name text;
BEGIN
  FOR c_name IN
    SELECT conname
    FROM pg_constraint
    WHERE conrelid = 'public.editorial_columns'::regclass
      AND contype = 'c'
      AND pg_get_constraintdef(oid) ILIKE '%category%'
  LOOP
    EXECUTE format('ALTER TABLE public.editorial_columns DROP CONSTRAINT IF EXISTS %I', c_name);
  END LOOP;
END $$;

ALTER TABLE public.editorial_columns
  ADD CONSTRAINT editorial_columns_category_check
  CHECK (category IN (
    'siir',
    'oyku',
    'deneme',
    'makale',
    'elestiri',
    'dusunceler',
    'gezi',
    'edebiyat',
    'sinema',
    'tiyatro',
    'sanat',
    'muzik'
  ));
