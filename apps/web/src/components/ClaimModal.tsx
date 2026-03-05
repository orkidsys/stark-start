import { useStore } from "../store/useStore";
import { X, ExternalLink, PartyPopper } from "lucide-react";

export function ClaimModal() {
  const { lastClaimResult, setLastClaimResult, claiming } = useStore();

  if (!lastClaimResult && !claiming) return null;

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-furtim-900 border border-furtim-700/50 rounded-2xl p-6 max-w-sm w-full relative">
        {claiming ? (
          <div className="text-center py-8">
            <div className="animate-spin text-4xl mb-4">⏳</div>
            <h3 className="text-xl font-bold mb-2">Claiming Treasure...</h3>
            <p className="text-furtim-400 text-sm">
              Your reward is being processed on Starknet
            </p>
            <div className="mt-4 h-1 bg-furtim-800 rounded-full overflow-hidden">
              <div className="h-full bg-furtim-500 rounded-full animate-pulse w-2/3" />
            </div>
          </div>
        ) : lastClaimResult?.success ? (
          <div className="text-center py-4">
            <button
              onClick={() => setLastClaimResult(null)}
              className="absolute top-4 right-4 text-furtim-500 hover:text-white"
            >
              <X size={20} />
            </button>

            <PartyPopper className="mx-auto mb-3 text-yellow-400" size={48} />
            <h3 className="text-2xl font-bold mb-2">Treasure Found!</h3>

            <div className="bg-furtim-950 rounded-xl p-4 my-4">
              <p className="text-furtim-400 text-sm mb-1">You earned</p>
              <p className="text-3xl font-bold bg-gradient-to-r from-yellow-400 to-orange-400 bg-clip-text text-transparent">
                {lastClaimResult.rewardAmount} STRK
              </p>
            </div>

            <a
              href={`https://sepolia.starkscan.co/tx/${lastClaimResult.txHash}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-furtim-400 hover:text-furtim-300 text-sm"
            >
              View on Starkscan <ExternalLink size={14} />
            </a>

            <button
              onClick={() => setLastClaimResult(null)}
              className="block w-full mt-4 py-3 bg-furtim-600 hover:bg-furtim-500 rounded-xl font-medium transition"
            >
              Continue Hunting
            </button>
          </div>
        ) : (
          <div className="text-center py-4">
            <button
              onClick={() => setLastClaimResult(null)}
              className="absolute top-4 right-4 text-furtim-500 hover:text-white"
            >
              <X size={20} />
            </button>
            <div className="text-4xl mb-3">❌</div>
            <h3 className="text-xl font-bold mb-2">Claim Failed</h3>
            <p className="text-furtim-400 text-sm">
              Something went wrong. Please try again.
            </p>
            <button
              onClick={() => setLastClaimResult(null)}
              className="block w-full mt-4 py-3 bg-furtim-700 hover:bg-furtim-600 rounded-xl font-medium transition"
            >
              Dismiss
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
