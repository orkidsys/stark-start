import { Clock, MapPin, Coins, BarChart3 } from "lucide-react";

interface PoolCardProps {
  pool: {
    id: string;
    name: string;
    total_amount: string;
    remaining_amount: string;
    total_drops: number;
    claimed_drops: number;
    min_reward: string;
    max_reward: string;
    is_active: boolean;
    expires_at: string;
    creator_address: string;
  };
  onClick?: () => void;
}

export function PoolCard({ pool, onClick }: PoolCardProps) {
  const claimRate =
    pool.total_drops > 0
      ? ((pool.claimed_drops / pool.total_drops) * 100).toFixed(0)
      : "0";

  const isExpired = new Date(pool.expires_at) < new Date();
  const daysLeft = Math.max(
    0,
    Math.ceil(
      (new Date(pool.expires_at).getTime() - Date.now()) / (1000 * 60 * 60 * 24)
    )
  );

  return (
    <div
      onClick={onClick}
      className={`bg-furtim-900/50 border border-furtim-700/30 rounded-xl p-4 hover:border-furtim-600/50 transition cursor-pointer ${
        !pool.is_active || isExpired ? "opacity-50" : ""
      }`}
    >
      <div className="flex items-start justify-between mb-3">
        <h3 className="font-bold text-lg">{pool.name}</h3>
        <span
          className={`text-xs px-2 py-1 rounded-full ${
            pool.is_active && !isExpired
              ? "bg-green-900/50 text-green-400"
              : "bg-red-900/50 text-red-400"
          }`}
        >
          {pool.is_active && !isExpired ? "Active" : "Inactive"}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-3 text-sm">
        <div className="flex items-center gap-2 text-furtim-300">
          <Coins size={14} />
          <span>
            {pool.remaining_amount} / {pool.total_amount} STRK
          </span>
        </div>

        <div className="flex items-center gap-2 text-furtim-300">
          <MapPin size={14} />
          <span>
            {pool.claimed_drops}/{pool.total_drops} claimed
          </span>
        </div>

        <div className="flex items-center gap-2 text-furtim-300">
          <BarChart3 size={14} />
          <span>
            {pool.min_reward} - {pool.max_reward} STRK
          </span>
        </div>

        <div className="flex items-center gap-2 text-furtim-300">
          <Clock size={14} />
          <span>{isExpired ? "Expired" : `${daysLeft}d left`}</span>
        </div>
      </div>

      {/* Progress bar */}
      <div className="mt-3">
        <div className="h-1.5 bg-furtim-800 rounded-full overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-furtim-500 to-purple-500 rounded-full transition-all"
            style={{ width: `${claimRate}%` }}
          />
        </div>
        <p className="text-xs text-furtim-500 mt-1">{claimRate}% claimed</p>
      </div>
    </div>
  );
}
