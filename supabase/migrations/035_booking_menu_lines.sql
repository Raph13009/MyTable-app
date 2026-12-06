-- #28 — lignes menu avec quantité (menus adultes / enfants)
ALTER TABLE booking_requests
ADD COLUMN IF NOT EXISTS menu_lines JSONB DEFAULT NULL;

COMMENT ON COLUMN booking_requests.menu_lines IS
  'Array JSON des lignes menu tarifaires. Format: [{"menu_id":"uuid|null","name":"string","unit_price":number,"quantity":int,"description":"string?"}, ...]. NULL = legacy (menu_id × guests_count).';
