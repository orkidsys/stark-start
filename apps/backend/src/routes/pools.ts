import { Router } from "express";
import { supabase } from "../lib/supabase.js";
import { generateQRBatch } from "../lib/qr.js";

export const poolRoutes = Router();

// ─── Create Pool (off-chain metadata + QR generation) ───
poolRoutes.post("/", async (req, res, next) => {
  try {
    const {
      creatorAddress,
      name,
      totalAmount,
      totalDrops,
      minReward,
      maxReward,
      expiryDays,
      locations,
    } = req.body;

    // Validate
    if (!creatorAddress || !totalAmount || !totalDrops || !locations?.length) {
      return res.status(400).json({
        success: false,
        error: "Missing required fields: creatorAddress, totalAmount, totalDrops, locations",
      });
    }

    if (locations.length !== totalDrops) {
      return res.status(400).json({
        success: false,
        error: `locations count (${locations.length}) must match totalDrops (${totalDrops})`,
      });
    }

    const expiresAt = new Date(
      Date.now() + (expiryDays || 30) * 24 * 60 * 60 * 1000
    ).toISOString();

    // 1. Insert pool into Supabase
    const { data: pool, error: poolError } = await supabase
      .from("pools")
      .insert({
        creator_address: creatorAddress,
        name: name || "Unnamed Pool",
        total_amount: totalAmount,
        remaining_amount: totalAmount,
        total_drops: totalDrops,
        claimed_drops: 0,
        min_reward: minReward || "1",
        max_reward: maxReward || totalAmount,
        is_active: true,
        expires_at: expiresAt,
      })
      .select()
      .single();

    if (poolError) {
      console.error("Pool insert error:", poolError);
      return res.status(500).json({ success: false, error: "Failed to create pool" });
    }

    // 2. Generate QR codes
    const qrDrops = await generateQRBatch(
      pool.id,
      locations.map((l: any) => ({ lat: l.latitude || l.lat, lng: l.longitude || l.lng }))
    );

    // 3. Insert QR drops into Supabase
    const qrInserts = qrDrops.map((qr) => ({
      pool_id: pool.id,
      nonce: qr.nonce,
      qr_hash: qr.qrHash,
      qr_data: qr.qrData,
      qr_image_url: qr.qrImageDataUrl,
      latitude: qr.latitude,
      longitude: qr.longitude,
      is_claimed: false,
    }));

    const { error: qrError } = await supabase.from("qr_drops").insert(qrInserts);

    if (qrError) {
      console.error("QR insert error:", qrError);
      return res.status(500).json({ success: false, error: "Failed to create QR drops" });
    }

    res.status(201).json({
      success: true,
      data: {
        pool,
        qrDrops: qrDrops.map((qr) => ({
          nonce: qr.nonce,
          qrHash: qr.qrHash,
          qrImageDataUrl: qr.qrImageDataUrl,
          latitude: qr.latitude,
          longitude: qr.longitude,
        })),
        qrHashes: qrDrops.map((qr) => qr.qrHash),
      },
    });
  } catch (err) {
    next(err);
  }
});

// ─── Get Pool by ID ───
poolRoutes.get("/:poolId", async (req, res, next) => {
  try {
    const { poolId } = req.params;

    const { data: pool, error } = await supabase
      .from("pools")
      .select("*")
      .eq("id", poolId)
      .single();

    if (error || !pool) {
      return res.status(404).json({ success: false, error: "Pool not found" });
    }

    res.json({ success: true, data: pool });
  } catch (err) {
    next(err);
  }
});

// ─── List All Active Pools ───
poolRoutes.get("/", async (req, res, next) => {
  try {
    const { data: pools, error } = await supabase
      .from("pools")
      .select("*")
      .eq("is_active", true)
      .order("created_at", { ascending: false });

    if (error) {
      return res.status(500).json({ success: false, error: "Failed to fetch pools" });
    }

    res.json({ success: true, data: pools });
  } catch (err) {
    next(err);
  }
});

// ─── Get Pool Stats ───
poolRoutes.get("/:poolId/stats", async (req, res, next) => {
  try {
    const { poolId } = req.params;

    const [poolRes, claimsRes, qrRes] = await Promise.all([
      supabase.from("pools").select("*").eq("id", poolId).single(),
      supabase
        .from("claims")
        .select("*")
        .eq("pool_id", poolId)
        .order("created_at", { ascending: false })
        .limit(20),
      supabase
        .from("qr_drops")
        .select("id, is_claimed, reward_amount")
        .eq("pool_id", poolId),
    ]);

    if (poolRes.error || !poolRes.data) {
      return res.status(404).json({ success: false, error: "Pool not found" });
    }

    const pool = poolRes.data;
    const claims = claimsRes.data || [];
    const qrDrops = qrRes.data || [];

    const claimedDrops = qrDrops.filter((q: any) => q.is_claimed);
    const totalRewardsClaimed = claims.reduce(
      (sum: number, c: any) => sum + parseFloat(c.reward_amount || "0"),
      0
    );

    res.json({
      success: true,
      data: {
        pool,
        claimRate:
          qrDrops.length > 0
            ? ((claimedDrops.length / qrDrops.length) * 100).toFixed(1)
            : "0",
        avgReward:
          claims.length > 0
            ? (totalRewardsClaimed / claims.length).toFixed(4)
            : "0",
        recentClaims: claims.slice(0, 10),
        totalRewardsClaimed: totalRewardsClaimed.toString(),
      },
    });
  } catch (err) {
    next(err);
  }
});

// ─── Update Pool On-Chain ID (after contract deployment) ───
poolRoutes.patch("/:poolId/onchain", async (req, res, next) => {
  try {
    const { poolId } = req.params;
    const { poolIdOnchain } = req.body;

    const { data, error } = await supabase
      .from("pools")
      .update({ pool_id_onchain: poolIdOnchain })
      .eq("id", poolId)
      .select()
      .single();

    if (error) {
      return res.status(500).json({ success: false, error: "Failed to update pool" });
    }

    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

// ─── Get QR Codes for a Pool (creator only) ───
poolRoutes.get("/:poolId/qr-codes", async (req, res, next) => {
  try {
    const { poolId } = req.params;

    const { data: qrDrops, error } = await supabase
      .from("qr_drops")
      .select("*")
      .eq("pool_id", poolId)
      .order("created_at", { ascending: true });

    if (error) {
      return res.status(500).json({ success: false, error: "Failed to fetch QR codes" });
    }

    res.json({ success: true, data: qrDrops });
  } catch (err) {
    next(err);
  }
});
