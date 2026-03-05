const API_BASE = import.meta.env.VITE_BACKEND_URL || "";

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...options?.headers,
    },
  });

  const data = await res.json();

  if (!res.ok || !data.success) {
    throw new Error(data.error || `Request failed: ${res.status}`);
  }

  return data.data;
}

// ─── Pools ───

export async function fetchPools() {
  return request<any[]>("/api/pools");
}

export async function fetchPool(poolId: string) {
  return request<any>(`/api/pools/${poolId}`);
}

export async function fetchPoolStats(poolId: string) {
  return request<any>(`/api/pools/${poolId}/stats`);
}

export async function fetchPoolQRCodes(poolId: string) {
  return request<any[]>(`/api/pools/${poolId}/qr-codes`);
}

export async function createPool(data: {
  creatorAddress: string;
  name: string;
  totalAmount: string;
  totalDrops: number;
  minReward: string;
  maxReward: string;
  expiryDays: number;
  locations: Array<{ lat: number; lng: number }>;
}) {
  return request<any>("/api/pools", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export async function updatePoolOnchain(poolId: string, poolIdOnchain: string) {
  return request<any>(`/api/pools/${poolId}/onchain`, {
    method: "PATCH",
    body: JSON.stringify({ poolIdOnchain }),
  });
}

// ─── Claims ───

export async function verifyClaim(data: {
  poolId: string;
  nonce: string;
  latitude: number;
  longitude: number;
  walletAddress: string;
}) {
  return request<{
    approved: boolean;
    qrHash: string;
    qrDropId: string;
    distance: number;
    poolIdOnchain: string;
    message: string;
  }>("/api/claims/verify", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export async function recordClaim(data: {
  poolId: string;
  qrDropId: string;
  claimerAddress: string;
  rewardAmount: string;
  txHash: string;
  latitude: number;
  longitude: number;
}) {
  return request<any>("/api/claims/record", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export async function fetchClaimHistory(address: string) {
  return request<{
    claims: any[];
    totalClaimed: string;
    claimCount: number;
  }>(`/api/claims/history/${address}`);
}

// ─── Treasures ───

export async function fetchActiveTreasures() {
  return request<any[]>("/api/treasures/active");
}

export async function fetchNearbyTreasures(lat: number, lng: number, radius?: number) {
  const params = new URLSearchParams({
    lat: lat.toString(),
    lng: lng.toString(),
    ...(radius ? { radius: radius.toString() } : {}),
  });
  return request<any[]>(`/api/treasures/nearby?${params}`);
}

// ─── Leaderboard ───

export async function fetchLeaderboard(limit?: number) {
  const params = limit ? `?limit=${limit}` : "";
  return request<any[]>(`/api/leaderboard${params}`);
}

export async function fetchPoolLeaderboard(poolId: string, limit?: number) {
  const params = limit ? `?limit=${limit}` : "";
  return request<any[]>(`/api/leaderboard/${poolId}${params}`);
}
