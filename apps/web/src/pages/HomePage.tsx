import { Link } from "react-router-dom";
import { useStore } from "../store/useStore";
import { Map, QrCode, PlusCircle, Trophy } from "lucide-react";

export function HomePage() {
  const { wallet, connectWallet, connecting } = useStore();

  return (
    <div className="max-w-2xl mx-auto px-4 py-8">
      {/* Hero */}
      <div className="text-center mb-12">
        <h1 className="text-5xl font-bold mb-4">
          <span className="bg-gradient-to-r from-furtim-400 via-purple-400 to-pink-400 bg-clip-text text-transparent">
            furtim
          </span>
        </h1>
        <p className="text-xl text-furtim-300 mb-2">Seek. Scan. Earn.</p>
        <p className="text-furtim-500 max-w-md mx-auto">
          Discover hidden QR treasures on the world map. Scan them to unlock
          random STRK rewards from community-funded pools.
        </p>
      </div>

      {/* Connect CTA */}
      {!wallet.isConnected && (
        <div className="text-center mb-10">
          <button
            onClick={connectWallet}
            disabled={connecting}
            className="px-8 py-4 bg-gradient-to-r from-furtim-600 to-purple-600 hover:from-furtim-500 hover:to-purple-500 rounded-xl text-lg font-semibold transition-all shadow-lg shadow-furtim-600/25"
          >
            {connecting ? "Connecting..." : "Connect Wallet to Start"}
          </button>
          <p className="text-furtim-600 text-sm mt-3">
            No seed phrases needed — sign in with social accounts
          </p>
        </div>
      )}

      {/* Feature Cards */}
      <div className="grid grid-cols-2 gap-4">
        <Link
          to="/hunt"
          className="bg-furtim-900/50 border border-furtim-700/30 rounded-xl p-5 hover:border-furtim-600/50 transition group"
        >
          <Map className="text-furtim-400 mb-3 group-hover:scale-110 transition" size={28} />
          <h3 className="font-bold mb-1">Treasure Map</h3>
          <p className="text-sm text-furtim-500">
            Explore the world map and find hidden treasure spots near you
          </p>
        </Link>

        <Link
          to="/scan"
          className="bg-furtim-900/50 border border-furtim-700/30 rounded-xl p-5 hover:border-furtim-600/50 transition group"
        >
          <QrCode className="text-purple-400 mb-3 group-hover:scale-110 transition" size={28} />
          <h3 className="font-bold mb-1">Scan QR</h3>
          <p className="text-sm text-furtim-500">
            Found a treasure? Scan the QR code to claim your STRK reward
          </p>
        </Link>

        <Link
          to="/create"
          className="bg-furtim-900/50 border border-furtim-700/30 rounded-xl p-5 hover:border-furtim-600/50 transition group"
        >
          <PlusCircle className="text-green-400 mb-3 group-hover:scale-110 transition" size={28} />
          <h3 className="font-bold mb-1">Create Pool</h3>
          <p className="text-sm text-furtim-500">
            Fund a treasure pool and deploy QR drops for others to find
          </p>
        </Link>

        <Link
          to="/leaderboard"
          className="bg-furtim-900/50 border border-furtim-700/30 rounded-xl p-5 hover:border-furtim-600/50 transition group"
        >
          <Trophy className="text-yellow-400 mb-3 group-hover:scale-110 transition" size={28} />
          <h3 className="font-bold mb-1">Leaderboard</h3>
          <p className="text-sm text-furtim-500">
            See the top treasure hunters and their total earnings
          </p>
        </Link>
      </div>

      {/* How it works */}
      <div className="mt-12">
        <h2 className="text-xl font-bold mb-6 text-center">How It Works</h2>
        <div className="space-y-4">
          {[
            { step: "1", title: "Explore", desc: "Open the treasure map and find QR spots near you" },
            { step: "2", title: "Walk", desc: "Get within 100 meters of a treasure location" },
            { step: "3", title: "Scan", desc: "Scan the QR code with your camera" },
            { step: "4", title: "Earn", desc: "Receive a random STRK reward — gasless and instant!" },
          ].map((item) => (
            <div key={item.step} className="flex items-start gap-4">
              <div className="w-8 h-8 rounded-full bg-furtim-700 flex items-center justify-center text-sm font-bold shrink-0">
                {item.step}
              </div>
              <div>
                <h3 className="font-semibold">{item.title}</h3>
                <p className="text-sm text-furtim-400">{item.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Built on Starknet badge */}
      <div className="text-center mt-12 text-furtim-600 text-sm">
        Built on Starknet • Powered by Starkzap SDK • Gasless transactions
      </div>
    </div>
  );
}
