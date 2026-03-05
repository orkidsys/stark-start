import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import { poolRoutes } from "./routes/pools.js";
import { claimRoutes } from "./routes/claims.js";
import { treasureRoutes } from "./routes/treasures.js";
import { leaderboardRoutes } from "./routes/leaderboard.js";

const app = express();
const PORT = process.env.PORT || 3001;

// ─── Middleware ───
app.use(helmet());
app.use(cors({ origin: "*" }));
app.use(express.json());

// ─── Health Check ───
app.get("/health", (_req, res) => {
  res.json({ status: "ok", service: "furtim-backend", timestamp: new Date().toISOString() });
});

// ─── API Routes ───
app.use("/api/pools", poolRoutes);
app.use("/api/claims", claimRoutes);
app.use("/api/treasures", treasureRoutes);
app.use("/api/leaderboard", leaderboardRoutes);

// ─── Error Handler ───
app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error("[ERROR]", err);
  res.status(err.status || 500).json({
    success: false,
    error: err.message || "Internal server error",
  });
});

app.listen(PORT, () => {
  console.log(`🏴‍☠️ furtim backend running on http://localhost:${PORT}`);
});

export default app;
