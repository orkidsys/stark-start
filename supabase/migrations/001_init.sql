-- ═══════════════════════════════════════════════════════════
-- furtim — Supabase Database Schema
-- Run this in your Supabase SQL Editor (Dashboard > SQL Editor)
-- ═══════════════════════════════════════════════════════════

-- ─── Pools Table ───
CREATE TABLE IF NOT EXISTS pools (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pool_id_onchain TEXT UNIQUE,
  creator_address TEXT NOT NULL,
  name TEXT NOT NULL DEFAULT 'Unnamed Pool',
  total_amount TEXT NOT NULL,
  remaining_amount TEXT NOT NULL,
  total_drops INTEGER NOT NULL,
  claimed_drops INTEGER NOT NULL DEFAULT 0,
  min_reward TEXT NOT NULL DEFAULT '1',
  max_reward TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ─── QR Drops Table ───
CREATE TABLE IF NOT EXISTS qr_drops (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pool_id UUID NOT NULL REFERENCES pools(id) ON DELETE CASCADE,
  nonce TEXT NOT NULL UNIQUE,
  qr_hash TEXT NOT NULL,
  qr_data TEXT NOT NULL,
  qr_image_url TEXT,
  latitude DOUBLE PRECISION NOT NULL,
  longitude DOUBLE PRECISION NOT NULL,
  is_claimed BOOLEAN NOT NULL DEFAULT false,
  claimed_by TEXT,
  reward_amount TEXT,
  claimed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ─── Claims Table ───
CREATE TABLE IF NOT EXISTS claims (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pool_id UUID NOT NULL REFERENCES pools(id) ON DELETE CASCADE,
  qr_drop_id UUID NOT NULL REFERENCES qr_drops(id) ON DELETE CASCADE,
  claimer_address TEXT NOT NULL,
  reward_amount TEXT NOT NULL,
  tx_hash TEXT,
  latitude DOUBLE PRECISION NOT NULL DEFAULT 0,
  longitude DOUBLE PRECISION NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ─── Indexes ───
CREATE INDEX IF NOT EXISTS idx_pools_creator ON pools(creator_address);
CREATE INDEX IF NOT EXISTS idx_pools_active ON pools(is_active) WHERE is_active = true;
CREATE INDEX IF NOT EXISTS idx_qr_drops_pool_id ON qr_drops(pool_id);
CREATE INDEX IF NOT EXISTS idx_qr_drops_nonce ON qr_drops(nonce);
CREATE INDEX IF NOT EXISTS idx_qr_drops_qr_hash ON qr_drops(qr_hash);
CREATE INDEX IF NOT EXISTS idx_qr_drops_claimed ON qr_drops(is_claimed) WHERE is_claimed = false;
CREATE INDEX IF NOT EXISTS idx_qr_drops_location ON qr_drops(latitude, longitude);
CREATE INDEX IF NOT EXISTS idx_claims_claimer ON claims(claimer_address);
CREATE INDEX IF NOT EXISTS idx_claims_pool_id ON claims(pool_id);

-- ─── Row Level Security ───
ALTER TABLE pools ENABLE ROW LEVEL SECURITY;
ALTER TABLE qr_drops ENABLE ROW LEVEL SECURITY;
ALTER TABLE claims ENABLE ROW LEVEL SECURITY;

-- Public read access (anyone can view pools, spots, claims)
CREATE POLICY "pools_public_read" ON pools FOR SELECT USING (true);
CREATE POLICY "qr_drops_public_read" ON qr_drops FOR SELECT USING (true);
CREATE POLICY "claims_public_read" ON claims FOR SELECT USING (true);

-- Service role has full access (backend uses service role key)
CREATE POLICY "pools_service_all" ON pools FOR ALL
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

CREATE POLICY "qr_drops_service_all" ON qr_drops FOR ALL
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

CREATE POLICY "claims_service_all" ON claims FOR ALL
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

-- ─── Leaderboard View ───
CREATE OR REPLACE VIEW leaderboard AS
SELECT
  claimer_address AS address,
  SUM(CAST(reward_amount AS NUMERIC)) AS total_claimed,
  COUNT(*) AS claim_count,
  ROW_NUMBER() OVER (ORDER BY SUM(CAST(reward_amount AS NUMERIC)) DESC) AS rank
FROM claims
GROUP BY claimer_address
ORDER BY total_claimed DESC;

-- ─── Updated At Trigger ───
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER pools_updated_at
  BEFORE UPDATE ON pools
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at();
