import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

if (!supabaseUrl || !supabaseServiceKey) {
  console.warn(
    "⚠️  SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY not set. Using mock mode."
  );
}

export const supabase = createClient(
  supabaseUrl || "http://localhost:54321",
  supabaseServiceKey || "mock-key"
);

// ─── Database Schema (run this in Supabase SQL editor) ───
/*
-- Pools table
CREATE TABLE pools (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pool_id_onchain TEXT UNIQUE,
  creator_address TEXT NOT NULL,
  name TEXT NOT NULL DEFAULT 'Unnamed Pool',
  total_amount TEXT NOT NULL,
  remaining_amount TEXT NOT NULL,
  total_drops INTEGER NOT NULL,
  claimed_drops INTEGER NOT NULL DEFAULT 0,
  min_reward TEXT NOT NULL,
  max_reward TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- QR Drops table
CREATE TABLE qr_drops (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pool_id UUID REFERENCES pools(id) ON DELETE CASCADE,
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

-- Claims table
CREATE TABLE claims (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pool_id UUID REFERENCES pools(id) ON DELETE CASCADE,
  qr_drop_id UUID REFERENCES qr_drops(id) ON DELETE CASCADE,
  claimer_address TEXT NOT NULL,
  reward_amount TEXT NOT NULL,
  tx_hash TEXT,
  latitude DOUBLE PRECISION NOT NULL,
  longitude DOUBLE PRECISION NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Leaderboard materialized view
CREATE OR REPLACE VIEW leaderboard AS
SELECT
  claimer_address AS address,
  SUM(CAST(reward_amount AS NUMERIC)) AS total_claimed,
  COUNT(*) AS claim_count,
  ROW_NUMBER() OVER (ORDER BY SUM(CAST(reward_amount AS NUMERIC)) DESC) AS rank
FROM claims
GROUP BY claimer_address
ORDER BY total_claimed DESC;

-- Pool-specific leaderboard function
CREATE OR REPLACE FUNCTION pool_leaderboard(p_pool_id UUID)
RETURNS TABLE (
  address TEXT,
  total_claimed NUMERIC,
  claim_count BIGINT,
  rank BIGINT
) AS $$
  SELECT
    claimer_address AS address,
    SUM(CAST(reward_amount AS NUMERIC)) AS total_claimed,
    COUNT(*) AS claim_count,
    ROW_NUMBER() OVER (ORDER BY SUM(CAST(reward_amount AS NUMERIC)) DESC) AS rank
  FROM claims
  WHERE pool_id = p_pool_id
  GROUP BY claimer_address
  ORDER BY total_claimed DESC;
$$ LANGUAGE sql;

-- Indexes
CREATE INDEX idx_qr_drops_pool_id ON qr_drops(pool_id);
CREATE INDEX idx_qr_drops_nonce ON qr_drops(nonce);
CREATE INDEX idx_qr_drops_qr_hash ON qr_drops(qr_hash);
CREATE INDEX idx_claims_claimer ON claims(claimer_address);
CREATE INDEX idx_claims_pool_id ON claims(pool_id);
CREATE INDEX idx_pools_creator ON pools(creator_address);
CREATE INDEX idx_pools_active ON pools(is_active) WHERE is_active = true;

-- Enable Row Level Security
ALTER TABLE pools ENABLE ROW LEVEL SECURITY;
ALTER TABLE qr_drops ENABLE ROW LEVEL SECURITY;
ALTER TABLE claims ENABLE ROW LEVEL SECURITY;

-- Public read policies
CREATE POLICY "Pools are viewable by everyone" ON pools FOR SELECT USING (true);
CREATE POLICY "QR drops viewable (no secrets)" ON qr_drops FOR SELECT USING (true);
CREATE POLICY "Claims are viewable by everyone" ON claims FOR SELECT USING (true);

-- Service role can do everything (backend uses service role key)
CREATE POLICY "Service role full access pools" ON pools FOR ALL USING (true);
CREATE POLICY "Service role full access qr_drops" ON qr_drops FOR ALL USING (true);
CREATE POLICY "Service role full access claims" ON claims FOR ALL USING (true);
*/
