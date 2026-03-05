import { Router } from "express";
import { supabase } from "../lib/supabase.js";

export const leaderboardRoutes = Router();

// ─── Global Leaderboard ───
leaderboardRoutes.get("/", async (req, res, next) => {
  try {
    const limit = parseInt(req.query.limit as string) || 50;

    const { data, error } = await supabase
      .from("claims")
      .select("claimer_address, reward_amount")
      .order("created_at", { ascending: false });

    if (error) {
      return res.status(500).json({ success: false, error: "Failed to fetch leaderboard" });
    }

    // Aggregate by address
    const aggregated = new Map<string, { total: number; count: number }>();
    for (const claim of data || []) {
      const addr = claim.claimer_address;
      const existing = aggregated.get(addr) || { total: 0, count: 0 };
      existing.total += parseFloat(claim.reward_amount || "0");
      existing.count += 1;
      aggregated.set(addr, existing);
    }

    // Sort by total claimed
    const leaderboard = Array.from(aggregated.entries())
      .map(([address, stats]) => ({
        address,
        totalClaimed: stats.total.toFixed(4),
        claimCount: stats.count,
      }))
      .sort((a, b) => parseFloat(b.totalClaimed) - parseFloat(a.totalClaimed))
      .slice(0, limit)
      .map((entry, index) => ({ ...entry, rank: index + 1 }));

    res.json({ success: true, data: leaderboard });
  } catch (err) {
    next(err);
  }
});

// ─── Pool-Specific Leaderboard ───
leaderboardRoutes.get("/:poolId", async (req, res, next) => {
  try {
    const { poolId } = req.params;
    const limit = parseInt(req.query.limit as string) || 50;

    const { data, error } = await supabase
      .from("claims")
      .select("claimer_address, reward_amount")
      .eq("pool_id", poolId);

    if (error) {
      return res.status(500).json({ success: false, error: "Failed to fetch leaderboard" });
    }

    // Aggregate by address
    const aggregated = new Map<string, { total: number; count: number }>();
    for (const claim of data || []) {
      const addr = claim.claimer_address;
      const existing = aggregated.get(addr) || { total: 0, count: 0 };
      existing.total += parseFloat(claim.reward_amount || "0");
      existing.count += 1;
      aggregated.set(addr, existing);
    }

    const leaderboard = Array.from(aggregated.entries())
      .map(([address, stats]) => ({
        address,
        totalClaimed: stats.total.toFixed(4),
        claimCount: stats.count,
      }))
      .sort((a, b) => parseFloat(b.totalClaimed) - parseFloat(a.totalClaimed))
      .slice(0, limit)
      .map((entry, index) => ({ ...entry, rank: index + 1 }));

    res.json({ success: true, data: leaderboard });
  } catch (err) {
    next(err);
  }
});
