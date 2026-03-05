// ─── Shared Types ───

export interface TreasurePool {
  id: string;
  pool_id_onchain: string;
  creator_address: string;
  total_amount: string;
  remaining_amount: string;
  total_drops: number;
  claimed_drops: number;
  min_reward: string;
  max_reward: string;
  is_active: boolean;
  expires_at: string;
  created_at: string;
  updated_at: string;
}

export interface QRDrop {
  id: string;
  pool_id: string;
  nonce: string;
  qr_hash: string;
  qr_data: string;
  qr_image_url: string | null;
  latitude: number;
  longitude: number;
  is_claimed: boolean;
  claimed_by: string | null;
  reward_amount: string | null;
  claimed_at: string | null;
  created_at: string;
}

export interface ClaimRecord {
  id: string;
  pool_id: string;
  qr_drop_id: string;
  claimer_address: string;
  reward_amount: string;
  tx_hash: string;
  latitude: number;
  longitude: number;
  created_at: string;
}

export interface LeaderboardEntry {
  address: string;
  total_claimed: string;
  claim_count: number;
  rank: number;
}

export interface Coordinates {
  latitude: number;
  longitude: number;
}

export interface ClaimVerifyRequest {
  poolId: string;
  nonce: string;
  latitude: number;
  longitude: number;
  walletAddress: string;
}

export interface ClaimVerifyResponse {
  approved: boolean;
  qrHash: string;
  distance: number;
  message?: string;
}

export interface CreatePoolRequest {
  totalAmount: string;
  totalDrops: number;
  minReward: string;
  maxReward: string;
  expiryDays: number;
  locations: Coordinates[];
}

export interface PoolStatsResponse {
  pool: TreasurePool;
  claimRate: number;
  avgReward: string;
  recentClaims: ClaimRecord[];
  topClaimers: LeaderboardEntry[];
}

export interface ActiveTreasureSpot {
  id: string;
  poolId: string;
  poolName: string;
  latitude: number;
  longitude: number;
  isClaimed: boolean;
  rewardRange: string;
}

// API response wrapper
export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
}
