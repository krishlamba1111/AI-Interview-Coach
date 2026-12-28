import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import rateLimit from "express-rate-limit";
import authRouter from "./routes/auth.js";
import companiesRouter from "./routes/companies.js";
import interviewsRouter from "./routes/interviews.js";
import dsaRouter from "./routes/dsa.js";
import { pool } from "./db.js";
import { getRuntimeStatus } from "./runtimeMode.js";
import { verifyFreeGemini, GeminiUnavailable } from "./services/geminiService.js";
import { requireAuth } from "./middleware/auth.js";
import { startUserSheetSync } from "./services/userSheetSync.js";

dotenv.config();

if (!process.env.JWT_SECRET || process.env.JWT_SECRET === "REPLACE_WITH_RANDOM_SECRET") {
  throw new Error("JWT_SECRET is missing. Run START-KRISH-PROJECT.bat or configure server/.env.");
}
if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL is missing. Configure server/.env before starting the API.");
}

const app = express();
app.use(cors());
app.use(express.json({ limit: "256kb" }));

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 200,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many requests. Please try again later." },
});

const aiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 25,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "AI/sandbox rate limit reached. Slow down slightly." },
});

app.use("/api", apiLimiter);
app.use("/api/companies/search", aiLimiter);
app.use("/api/interviews", aiLimiter);
app.use("/api/dsa/submit", aiLimiter);

app.get("/api/runtime", (_req, res) => {
  res.json(getRuntimeStatus());
});

app.post("/api/runtime/verify-gemini", requireAuth, async (_req, res) => {
  try { await verifyFreeGemini(); res.json(getRuntimeStatus()); }
  catch (err) { res.status(503).json({ error: err instanceof GeminiUnavailable ? err.message : "Gemini verification failed." }); }
});

app.get("/api/health", async (_req, res) => {
  try {
    await pool.query("SELECT 1");
    res.json({ ok: true, database: "connected", service: "ai-interview-coach-api" });
  } catch (err) {
    console.error("Health database check failed:", err.message);
    res.status(503).json({ ok: false, database: "unavailable", service: "ai-interview-coach-api" });
  }
});

app.use("/api/auth", authRouter);
app.use("/api/companies", companiesRouter);
app.use("/api/interviews", interviewsRouter);
app.use("/api/dsa", dsaRouter);

app.use((err, _req, res, _next) => {
  console.error("Unhandled error:", err);
  res.status(500).json({ error: "Internal server error." });
});

const port = Number(process.env.PORT || 4000);
if (process.env.GEMINI_VERIFY_ON_START !== "0") {
  try {
    await verifyFreeGemini();
    console.log("Gemini connection verified.");
  } catch (error) {
    console.log("Gemini verification unavailable:", error instanceof GeminiUnavailable ? error.message : "Verification failed.");
  }
}
app.listen(port, () => {
  console.log(`AI Interview Coach API listening on http://localhost:${port}`);
  startUserSheetSync();
});
