-- Menu cover photo + display order.
-- Keeps existing menus intact; additive nullable columns only.
-- Also re-asserts 036 bilingual/details columns if a host never applied them.

ALTER TABLE menus
  ADD COLUMN IF NOT EXISTS name_en TEXT,
  ADD COLUMN IF NOT EXISTS description_en TEXT,
  ADD COLUMN IF NOT EXISTS details JSONB,
  ADD COLUMN IF NOT EXISTS photo_url TEXT,
  ADD COLUMN IF NOT EXISTS sort_order INTEGER;

COMMENT ON COLUMN menus.photo_url IS 'Optional cover image for the menu card on the public chef profile.';
COMMENT ON COLUMN menus.sort_order IS 'Display order among a chef’s menus (lower first). NULL treated as 0.';
COMMENT ON COLUMN menus.details IS
  'Structured courses JSON: [{key, selection: included|choice, items: [{name_fr, name_en}]}]. NULL = legacy free-text menu.';

-- Backfill sort_order from created_at so existing rows keep a stable order.
WITH ranked AS (
  SELECT
    id,
    ROW_NUMBER() OVER (
      PARTITION BY chef_id
      ORDER BY created_at ASC NULLS LAST, id ASC
    ) - 1 AS rn
  FROM menus
  WHERE sort_order IS NULL
)
UPDATE menus m
SET sort_order = ranked.rn
FROM ranked
WHERE m.id = ranked.id;
