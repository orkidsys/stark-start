import { useEffect, useState } from "react";
import { useStore } from "../store/useStore";
import { fetchClaimHistory } from "../services/api";
import { Coins, Hash, Clock, ExternalLink } from "lucide-react";

export function ProfilePage() {
  const { wallet, balance, connectWallet, connecting, refreshBalance } = useStore();
  const [history, setHistory] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!wallet.isConnected) return;

    setLoading(true);
    Promise.all([
      refreshBalance(),
      fetchClaimHistory(wallet.address).then(setHistory),
    ])
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [wallet.isConnected, wallet.address]);

  if (!wallet.isConnected) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16 text-center">
        <div className="text-4xl mb-4">👤</div>
        <h1 className="text-2xl font-bold mb-2">Profile</h1>
        <p className="text-furtim-400 mb-6">Connect your wallet to view your profile</p>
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
    <div className="max-w-lg mx-auto px-4 py-8">
      {/* Wallet Info */}
      <div className="bg-furtim-900/50 border border-furtim-700/30 rounded-xl p-6 mb-6">
        <div className="text-center">
          <div className="w-16 h-16 rounded-full bg-gradient-to-br from-furtim-500 to-purple-500 mx-auto mb-3 flex items-center justify-center text-2xl">
            🏴‍☠️
          </div>
          <p className="text-sm text-furtim-400 mb-1">
            {wallet.address.slice(0, 10)}...{wallet.address.slice(-8)}
          </p>
          <p className="text-3xl font-bold mt-2">{balance} STRK</p>
        </div>
      </div>

      {/* Stats */}
      {history && (
        <div className="grid grid-cols-2 gap-3 mb-6">
          <div className="bg-furtim-900/50 border border-furtim-700/30 rounded-xl p-4 text-center">
            <Coins className="mx-auto text-yellow-400 mb-1" size={20} />
            <p className="text-xl font-bold">{history.totalClaimed}</p>
            <p className="text-xs text-furtim-500">Total Earned (STRK)</p>
          </div>
          <div className="bg-furtim-900/50 border border-furtim-700/30 rounded-xl p-4 text-center">
            <Hash className="mx-auto text-furtim-400 mb-1" size={20} />
            <p className="text-xl font-bold">{history.claimCount}</p>
            <p className="text-xs text-furtim-500">Treasures Found</p>
          </div>
        </div>
      )}

      {/* Claim History */}
      <div>
        <h2 className="text-lg font-bold mb-3">Claim History</h2>

        {loading ? (
          <div className="text-center py-8 text-furtim-400 animate-pulse">Loading...</div>
        ) : !history?.claims?.length ? (
          <div className="text-center py-8">
            <p className="text-furtim-500">No claims yet. Start hunting! 🗺️</p>
          </div>
        ) : (
          <div className="space-y-2">
            {history.claims.map((claim: any) => (
              <div
                key={claim.id}
                className="bg-furtim-900/50 border border-furtim-700/20 rounded-lg px-4 py-3"
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="text-sm font-medium">
                    {claim.pools?.name || "Unknown Pool"}
                  </span>
                  <span className="text-green-400 font-bold">
                    +{claim.reward_amount} STRK
                  </span>
                </div>
                <div className="flex items-center gap-3 text-xs text-furtim-500">
                  <span className="flex items-center gap-1">
                    <Clock size={10} />
                    {new Date(claim.created_at).toLocaleDateString()}
                  </span>
                  {claim.tx_hash && (
                    <a
                      href={`https://sepolia.starkscan.co/tx/${claim.tx_hash}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-1 hover:text-furtim-300"
                    >
                      <ExternalLink size={10} /> Tx
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
