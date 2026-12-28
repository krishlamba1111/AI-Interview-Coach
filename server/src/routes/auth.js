import { Router } from "express";
import crypto from "crypto";
import { pool } from "../db.js";
import { signToken, requireAuth } from "../middleware/auth.js";
import { isNonEmptyString, isValidEmail } from "../middleware/validate.js";
import { queueUserSheetSync } from "../services/userSheetSync.js";

const router = Router();

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

function verifyPassword(password, stored) {
  const [salt, key] = String(stored || "").split(":");
  if (!salt || !key) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(key, "hex");
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

router.post("/register", async (req, res) => {
  const { fullName, email, password } = req.body || {};
  if (!isNonEmptyString(fullName, 120) || !isValidEmail(email) || typeof password !== "string" || password.length < 8) {
    return res.status(400).json({ error: "Provide full name, valid email, and a password (min 8 chars)." });
  }
  const normalizedEmail = email.trim().toLowerCase();
  try {
    const existing = await pool.query("SELECT id FROM users WHERE email = $1", [normalizedEmail]);
    if (existing.rows.length) {
      return res.status(409).json({ error: "An account with this email already exists." });
    }
    const { rows } = await pool.query(
      `INSERT INTO users (full_name, email, password_hash)
       VALUES ($1, $2, $3)
       RETURNING id, full_name, email, created_at`,
      [fullName.trim(), normalizedEmail, hashPassword(password)]
    );
    const user = rows[0];
    queueUserSheetSync();
    return res.status(201).json({ token: signToken(user), user });
  } catch (err) {
    console.error("Register error:", err);
    return res.status(500).json({ error: "Database error while creating account." });
  }
});

router.post("/login", async (req, res) => {
  const { email, password } = req.body || {};
  if (!isValidEmail(email) || typeof password !== "string" || !password) {
    return res.status(400).json({ error: "Valid email and password are required." });
  }
  try {
    const { rows } = await pool.query(
      "SELECT id, full_name, email, password_hash, created_at FROM users WHERE email = $1",
      [email.trim().toLowerCase()]
    );
    const user = rows[0];
    if (!user || !verifyPassword(password, user.password_hash)) {
      return res.status(401).json({ error: "Invalid email or password." });
    }
    const safeUser = { id: user.id, full_name: user.full_name, email: user.email, created_at: user.created_at };
    return res.json({ token: signToken(safeUser), user: safeUser });
  } catch (err) {
    console.error("Login error:", err);
    return res.status(500).json({ error: "Authentication service unavailable." });
  }
});

router.get("/me", requireAuth, async (req, res) => {
  try {
    const { rows } = await pool.query(
      "SELECT id, full_name, email, created_at FROM users WHERE id = $1",
      [req.user.id]
    );
    if (!rows.length) return res.status(404).json({ error: "User not found." });
    return res.json({ user: rows[0] });
  } catch (err) {
    console.error("Auth me error:", err);
    return res.status(500).json({ error: "Failed to load user profile." });
  }
});

export default router;
