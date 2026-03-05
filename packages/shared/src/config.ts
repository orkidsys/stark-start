// ─── Shared Configuration ───

export const NETWORKS = {
  sepolia: {
    name: "sepolia",
    rpcUrl: "https://starknet-sepolia.public.blastapi.io",
    strkToken: "0x04718f5a0fc34cc1af16a1cdee98ffb20c31f5cd61d6ab07201858f4287c938d",
  },
  mainnet: {
    name: "mainnet",
    rpcUrl: "https://starknet-mainnet.public.blastapi.io",
    strkToken: "0x04718f5a0fc34cc1af16a1cdee98ffb20c31f5cd61d6ab07201858f4287c938d",
  },
} as const;

export type NetworkName = keyof typeof NETWORKS;

export function getNetworkConfig(network: string = "sepolia") {
  const config = NETWORKS[network as NetworkName];
  if (!config) throw new Error(`Unknown network: ${network}`);
  return config;
}

// Max distance in meters for GPS proximity validation
export const MAX_CLAIM_DISTANCE_M = 100;

// QR deep link prefix
export const QR_LINK_PREFIX = "furtim://claim";

// Rate limits
export const RATE_LIMITS = {
  claimsPerMinutePerIP: 5,
  claimsPerMinutePerWallet: 2,
  poolCreationsPerHour: 3,
};
