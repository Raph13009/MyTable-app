-- Structured bilingual menu details for chef profile cards.
-- Additive + nullable: existing menus keep working with name/description only.

ALTER TABLE menus
  ADD COLUMN IF NOT EXISTS name_en TEXT,
  ADD COLUMN IF NOT EXISTS description_en TEXT,
  ADD COLUMN IF NOT EXISTS details JSONB;

COMMENT ON COLUMN menus.name_en IS 'Optional English menu title; falls back to name (FR).';
COMMENT ON COLUMN menus.description_en IS 'Optional English format description; falls back to description (FR).';
COMMENT ON COLUMN menus.details IS
  'Structured courses JSON: [{key, selection: included|choice, items: [{name_fr, name_en}]}]. NULL = legacy free-text menu.';
