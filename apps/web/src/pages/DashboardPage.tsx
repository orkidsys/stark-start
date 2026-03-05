import { useEffect, useState } from "react";
import { useStore } from "../store/useStore";
import { fetchPools, fetchPoolStats } from "../services/api";
import { PoolCard } from "../components/PoolCard";
import { BarChart3, Coins, MapPin, Users } from "lucide-react";

export function DashboardPage() {
  const { wallet, connectWallet, connecting } = useStore();
  const [pools, setPools] = useState<any[]>([]);
  const [selectedPool, setSelectedPool] = useState<any>(null);
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!wallet.isConnected) return;

    fetchPools()
      .then((allPools) => {
        // Filter to creator's pools
        const myPools = allPools.filter(
          (p: any) =>
            p.creator_address?.toLowerCase() === wallet.address?.toLowerCase()
        );
        setPools(myPools);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [wallet.isConnected, wallet.address]);

  async function loadStats(poolId: string) {
    try {
      const data = await fetchPoolStats(poolId);
      setStats(data);
    } catch (err) {
      console.error("Failed to load stats:", err);
    }
  }

  if (!wallet.isConnected) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16 text-center">
        <div className="text-4xl mb-4">📊</div>
        <h1 className="text-2xl font-bold mb-2">Pool Dashboard</h1>
        <p className="text-furtim-400 mb-6">
          Connect your wallet to view your treasure pools
        </p>
        <button
          onClick={connectWallet}
          disabled={connecting}
          className="px-6 py-3 bg-furtim-600 hover:bg-furtim-500 rounded-xl font-medium transition"
        >
          {connecting ? "Connecting..." : "Connect Wallet"}
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto px-4 py-8">
      <h1 className="text-2xl font-bold mb-6">My Pools</h1>

      {loading ? (
        <div className="text-center py-12 text-furtim-400 animate-pulse">
          Loading your pools...
        </div>
      ) : pools.length === 0 ? (
        <div className="text-center py-12">
          <div className="text-4xl mb-4">📭</div>
          <p className="text-furtim-400 mb-4">You haven't created any pools yet</p>
          <a
            href="/create"
            className="inline-block px-6 py-3 bg-furtim-600 hover:bg-furtim-500 rounded-xl font-medium transition"
          >
            Create Your First Pool
          </a>
        </div>
      ) : (
        <div className="space-y-4">
          {pools.map((pool: any) => (
            <PoolCard
              key={pool.id}
              pool={pool}
              onClick={() => {
                setSelectedPool(pool);
                loadStats(pool.id);
              }}
            />
          ))}
        </div>
      )}

      {/* Stats Panel */}
      {selectedPool && stats && (
        <div className="mt-8 bg-furtim-900/50 border border-furtim-700/30 rounded-xl p-6">
          <h2 className="text-xl font-bold mb-4">{selectedPool.name} — Stats</h2>

          <div className="grid grid-cols-2 gap-4 mb-6">
            <div className="bg-furtim-950 rounded-xl p-4 text-center">
              <BarChart3 className="mx-auto text-furtim-400 mb-2" size={24} />
              <p className="text-2xl font-bold">{stats.claimRate}%</p>
              <p className="text-xs text-furtim-500">Claim Rate</p>
            </div>
            <div className="bg-furtim-950 rounded-xl p-4 text-center">
              <Coins className="mx-auto text-yellow-400 mb-2" size={24} />
              <p className="text-2xl font-bold">{stats.avgReward}</p>
              <p className="text-xs text-furtim-500">Avg Reward (STRK)</p>
            </div>
          </div>

          {/* Recent Claims */}
          {stats.recentClaims?.length > 0 && (
            <div>
              <h3 className="font-semibold mb-3">Recent Claims</h3>
              <div className="space-y-2">
                {stats.recentClaims.map((claim: any) => (
                  <div
                    key={claim.id}
                    className="flex items-center justify-between bg-furtim-950 rounded-lg px-3 py-2 text-sm"
                  >
                    <span className="text-furtim-400">
                      {claim.claimer_address?.slice(0, 8)}...
                    </span>
                    <span className="text-green-400 font-medium">
                      +{claim.reward_amount} STRK
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
