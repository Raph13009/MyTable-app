-- Suggestions / rectifications on the transactional email flow catalog (admin).
CREATE TABLE IF NOT EXISTS email_flow_suggestions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  body TEXT NOT NULL,
  scenario TEXT,
  email_ref TEXT,
  status TEXT NOT NULL DEFAULT 'open'
    CHECK (status IN ('open', 'done', 'dismissed')),
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  resolved_at TIMESTAMPTZ,
  admin_note TEXT
);

CREATE INDEX IF NOT EXISTS idx_email_flow_suggestions_status_created
  ON email_flow_suggestions (status, created_at DESC);

ALTER TABLE email_flow_suggestions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Service role only" ON email_flow_suggestions;
CREATE POLICY "Service role only" ON email_flow_suggestions FOR ALL USING (false);

GRANT ALL ON TABLE email_flow_suggestions TO service_role;
GRANT SELECT, INSERT, UPDATE ON TABLE email_flow_suggestions TO authenticated;
