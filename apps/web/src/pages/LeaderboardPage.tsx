import { useEffect, useState } from "react";
import { fetchLeaderboard } from "../services/api";
import { Trophy, Medal } from "lucide-react";

export function LeaderboardPage() {
  const [entries, setEntries] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchLeaderboard(50)
      .then(setEntries)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const rankIcon = (rank: number) => {
    if (rank === 1) return "🥇";
    if (rank === 2) return "🥈";
    if (rank === 3) return "🥉";
    return `#${rank}`;
  };

  return (
    <div className="max-w-lg mx-auto px-4 py-8">
      <div className="text-center mb-6">
        <Trophy className="mx-auto text-yellow-400 mb-2" size={32} />
        <h1 className="text-2xl font-bold">Leaderboard</h1>
        <p className="text-furtim-400 text-sm">Top treasure hunters</p>
      </div>

      {loading ? (
        <div className="text-center py-12 text-furtim-400 animate-pulse">
          Loading rankings...
        </div>
      ) : entries.length === 0 ? (
        <div className="text-center py-12">
          <p className="text-furtim-500">No claims yet. Be the first treasure hunter!</p>
        </div>
      ) : (
        <div className="space-y-2">
          {entries.map((entry: any) => (
            <div
              key={entry.address}
              className={`flex items-center gap-3 px-4 py-3 rounded-xl transition ${
                entry.rank <= 3
                  ? "bg-furtim-900/80 border border-furtim-600/30"
                  : "bg-furtim-900/30"
              }`}
            >
              <span className="text-lg w-10 text-center font-bold">
                {rankIcon(entry.rank)}
              </span>

              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate">
                  {entry.address.slice(0, 10)}...{entry.address.slice(-6)}
                </p>
                <p className="text-xs text-furtim-500">
                  {entry.claimCount} treasure{entry.claimCount !== 1 ? "s" : ""} found
                </p>
              </div>

              <div className="text-right">
                <p className="text-sm font-bold text-green-400">
                  {entry.totalClaimed} STRK
                </p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
