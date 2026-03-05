import { Router } from "express";
import { supabase } from "../lib/supabase.js";
import { validateProximity } from "../lib/gps.js";
import { computeQRHash } from "../lib/qr.js";
import { claimRateLimiter } from "../middleware/rateLimit.js";

export const claimRoutes = Router();

// ─── Verify Claim (GPS + QR validity check before on-chain tx) ───
claimRoutes.post("/verify", claimRateLimiter, async (req, res, next) => {
  try {
    const { poolId, nonce, latitude, longitude, walletAddress } = req.body;

    // Validate input
    if (!poolId || !nonce || latitude == null || longitude == null) {
      return res.status(400).json({
        success: false,
        error: "Missing required fields: poolId, nonce, latitude, longitude",
      });
    }

    // 1. Find QR drop
    const { data: qrDrop, error: qrError } = await supabase
      .from("qr_drops")
      .select("*, pools(*)")
      .eq("pool_id", poolId)
      .eq("nonce", nonce)
      .single();

    if (qrError || !qrDrop) {
      return res.status(404).json({
        success: false,
        error: "QR treasure not found",
      });
    }

    // 2. Check if already claimed
    if (qrDrop.is_claimed) {
      return res.status(409).json({
        success: false,
        error: "This treasure has already been claimed",
      });
    }

    // 3. Check pool is active
    const pool = qrDrop.pools;
    if (!pool || !pool.is_active) {
      return res.status(403).json({
        success: false,
        error: "This treasure pool is no longer active",
      });
    }

    // 4. Check pool not expired
    if (new Date(pool.expires_at) < new Date()) {
      return res.status(403).json({
        success: false,
        error: "This treasure pool has expired",
      });
    }

    // 5. Validate GPS proximity
    const proximity = validateProximity(
      { latitude, longitude },
      { latitude: qrDrop.latitude, longitude: qrDrop.longitude },
      100 // 100 meters
    );

    if (!proximity.valid) {
      return res.status(403).json({
        success: false,
        error: `Too far from treasure (${proximity.distance}m away, need to be within 100m)`,
        distance: proximity.distance,
      });
    }

    // 6. Compute QR hash (same as on-chain)
    const qrHash = computeQRHash(poolId, nonce);

    res.json({
      success: true,
      data: {
        approved: true,
        qrHash,
        qrDropId: qrDrop.id,
        distance: proximity.distance,
        poolIdOnchain: pool.pool_id_onchain,
        message: `Verified! You are ${proximity.distance}m from the treasure.`,
      },
    });
  } catch (err) {
    next(err);
  }
});

// ─── Record Claim (after successful on-chain tx) ───
claimRoutes.post("/record", async (req, res, next) => {
  try {
    const {
      poolId,
      qrDropId,
      claimerAddress,
      rewardAmount,
      txHash,
      latitude,
      longitude,
    } = req.body;

    if (!poolId || !qrDropId || !claimerAddress || !rewardAmount) {
      return res.status(400).json({
        success: false,
        error: "Missing required fields",
      });
    }

    // 1. Mark QR as claimed
    const { error: updateError } = await supabase
      .from("qr_drops")
      .update({
        is_claimed: true,
        claimed_by: claimerAddress,
        reward_amount: rewardAmount,
        claimed_at: new Date().toISOString(),
      })
      .eq("id", qrDropId);

    if (updateError) {
      console.error("QR update error:", updateError);
      return res.status(500).json({ success: false, error: "Failed to update QR drop" });
    }

    // 2. Update pool claimed_drops count
    const { data: pool } = await supabase
      .from("pools")
      .select("claimed_drops, remaining_amount")
      .eq("id", poolId)
      .single();

    if (pool) {
      const newRemaining = (
        parseFloat(pool.remaining_amount) - parseFloat(rewardAmount)
      ).toString();

      await supabase
        .from("pools")
        .update({
          claimed_drops: pool.claimed_drops + 1,
          remaining_amount: newRemaining,
          updated_at: new Date().toISOString(),
        })
        .eq("id", poolId);
    }

    // 3. Insert claim record
    const { data: claim, error: claimError } = await supabase
      .from("claims")
      .insert({
        pool_id: poolId,
        qr_drop_id: qrDropId,
        claimer_address: claimerAddress,
        reward_amount: rewardAmount,
        tx_hash: txHash || null,
        latitude: latitude || 0,
        longitude: longitude || 0,
      })
      .select()
      .single();

    if (claimError) {
      console.error("Claim insert error:", claimError);
      return res.status(500).json({ success: false, error: "Failed to record claim" });
    }

    res.status(201).json({
      success: true,
      data: claim,
    });
  } catch (err) {
    next(err);
  }
});

// ─── Get Claim History for a Wallet ───
claimRoutes.get("/history/:address", async (req, res, next) => {
  try {
    const { address } = req.params;
    const limit = parseInt(req.query.limit as string) || 50;

    const { data: claims, error } = await supabase
      .from("claims")
      .select("*, pools(name, min_reward, max_reward)")
      .eq("claimer_address", address)
      .order("created_at", { ascending: false })
      .limit(limit);

    if (error) {
      return res.status(500).json({ success: false, error: "Failed to fetch claims" });
    }

    const totalClaimed = (claims || []).reduce(
      (sum: number, c: any) => sum + parseFloat(c.reward_amount || "0"),
      0
    );

    res.json({
      success: true,
      data: {
        claims: claims || [],
        totalClaimed: totalClaimed.toString(),
        claimCount: claims?.length || 0,
      },
    });
  } catch (err) {
    next(err);
  }
});
