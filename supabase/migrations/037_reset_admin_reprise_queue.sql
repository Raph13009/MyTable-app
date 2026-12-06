-- Persistently clear the admin "À reprendre" queue without deleting bookings.
-- Tags open expired/refused sources with the existing [[mt:reassigned:]] marker
-- so they leave the badge/count while remaining in history.

UPDATE booking_requests
SET
  notes = CASE
    WHEN coalesce(trim(notes), '') = '' THEN '[[mt:reassigned:admin-reset-2026-04-06]]'
    ELSE trim(notes) || E'\n[[mt:reassigned:admin-reset-2026-04-06]]'
  END
WHERE status IN ('expired', 'refused')
  AND coalesce(notes, '') NOT LIKE '%[[mt:reassigned:%'
  AND coalesce(notes, '') NOT LIKE '%[[mt:reassign]]%';
