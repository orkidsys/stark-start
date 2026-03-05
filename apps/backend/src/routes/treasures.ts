import { Router } from "express";
import { supabase } from "../lib/supabase.js";

export const treasureRoutes = Router();

// ─── Get Active Treasure Spots (for world map) ───
treasureRoutes.get("/active", async (req, res, next) => {
  try {
    // Get all unclaimed QR drops from active pools
    const { data: spots, error } = await supabase
      .from("qr_drops")
      .select(`
        id,
        pool_id,
        latitude,
        longitude,
        is_claimed,
        pools!inner (
          id,
          name,
          min_reward,
          max_reward,
          is_active,
          expires_at
        )
      `)
      .eq("pools.is_active", true);

    if (error) {
      console.error("Treasure fetch error:", error);
      return res.status(500).json({ success: false, error: "Failed to fetch treasures" });
    }

    // Transform to map-friendly format
    const treasures = (spots || []).map((spot: any) => ({
      id: spot.id,
      poolId: spot.pool_id,
      poolName: spot.pools?.name || "Unknown Pool",
      latitude: spot.latitude,
      longitude: spot.longitude,
      isClaimed: spot.is_claimed,
      rewardRange: `${spot.pools?.min_reward || "?"} - ${spot.pools?.max_reward || "?"} STRK`,
    }));

    res.json({ success: true, data: treasures });
  } catch (err) {
    next(err);
  }
});

// ─── Get Nearby Treasures (within radius) ───
treasureRoutes.get("/nearby", async (req, res, next) => {
  try {
    const lat = parseFloat(req.query.lat as string);
    const lng = parseFloat(req.query.lng as string);
    const radiusKm = parseFloat(req.query.radius as string) || 5; // default 5km

    if (isNaN(lat) || isNaN(lng)) {
      return res.status(400).json({
        success: false,
        error: "Missing or invalid lat/lng query parameters",
      });
    }

    // Simple bounding box filter (approximate)
    const latDelta = radiusKm / 111.0; // ~111km per degree latitude
    const lngDelta = radiusKm / (111.0 * Math.cos((lat * Math.PI) / 180));

    const { data: spots, error } = await supabase
      .from("qr_drops")
      .select(`
        id,
        pool_id,
        latitude,
        longitude,
        is_claimed,
        pools!inner (
          id,
          name,
          min_reward,
          max_reward,
          is_active
        )
      `)
      .eq("is_claimed", false)
      .eq("pools.is_active", true)
      .gte("latitude", lat - latDelta)
      .lte("latitude", lat + latDelta)
      .gte("longitude", lng - lngDelta)
      .lte("longitude", lng + lngDelta);

    if (error) {
      return res.status(500).json({ success: false, error: "Failed to fetch nearby treasures" });
    }

    const treasures = (spots || []).map((spot: any) => ({
      id: spot.id,
      poolId: spot.pool_id,
      poolName: spot.pools?.name || "Unknown Pool",
      latitude: spot.latitude,
      longitude: spot.longitude,
      isClaimed: spot.is_claimed,
      rewardRange: `${spot.pools?.min_reward || "?"} - ${spot.pools?.max_reward || "?"} STRK`,
    }));

    res.json({ success: true, data: treasures });
  } catch (err) {
    next(err);
  }
});

// ─── Get Single Treasure Details ───
treasureRoutes.get("/:treasureId", async (req, res, next) => {
  try {
    const { treasureId } = req.params;

    const { data: treasure, error } = await supabase
      .from("qr_drops")
      .select(`
        *,
        pools (*)
      `)
      .eq("id", treasureId)
      .single();

    if (error || !treasure) {
      return res.status(404).json({ success: false, error: "Treasure not found" });
    }

    res.json({ success: true, data: treasure });
  } catch (err) {
    next(err);
  }
});
