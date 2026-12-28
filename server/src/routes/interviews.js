import { Router } from "express";
import { pool } from "../db.js";
import { HR_QUESTIONS, HR_BANK } from "../data/hrBank.js";
import { evaluateInterviewTurn, generateFinalReport, generateOpeningQuestion, GeminiUnavailable } from "../services/geminiService.js";
import { isGeminiReady } from "../runtimeMode.js";
import { requireAuth } from "../middleware/auth.js";
import { isNonEmptyString } from "../middleware/validate.js";

const router = Router();
router.get("/hr-bank", (_req, res) => res.json({ questions: HR_BANK }));
router.use(requireAuth);

const ALLOWED_TYPES = new Set(["HR", "Technical", "DSA", "Complete Mock Interview"]);
const ALLOWED_EXP = new Set(["Fresher", "Experienced"]);
const ALLOWED_DIFF = new Set(["Easy", "Medium", "Hard"]);
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

router.get("/sessions", async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT id, company_name, job_role, experience_level, interview_type,
              difficulty, current_difficulty, status, overall_score,
              completed_at, created_at, updated_at, report_json,
              EXISTS (SELECT 1 FROM interview_turns t
                WHERE t.session_id = interview_sessions.id AND t.evaluation->>'mode' = 'local-demo') AS is_demo
       FROM interview_sessions
       WHERE user_id = $1
       ORDER BY created_at DESC
       LIMIT 50`,
      [req.user.id]
    );
    const summary = await pool.query(
      `SELECT COUNT(*)::int AS total,
              AVG(overall_score) AS average
       FROM interview_sessions WHERE user_id = $1`,
      [req.user.id]
    );
    return res.json({ sessions: rows, summary: summary.rows[0] });
  } catch (err) {
    console.error("List sessions error:", err);
    return res.status(500).json({ error: "Failed to load interview history." });
  }
});

router.post("/sessions", async (req, res) => {
  const {
    companyId = null,
    companyName = "Target Company",
    jobRole = "Software Developer",
    experienceLevel = "Fresher",
    interviewType = "Complete Mock Interview",
    difficulty = "Medium",
    hrQuestionIndex = null,
    mode = "live",
  } = req.body || {};

  if (!isNonEmptyString(companyName, 150) || !isNonEmptyString(jobRole, 120)) {
    return res.status(400).json({ error: "Company name and job role are required." });
  }
  if (!ALLOWED_TYPES.has(interviewType) || !ALLOWED_EXP.has(experienceLevel) || !ALLOWED_DIFF.has(difficulty)) {
    return res.status(400).json({ error: "Invalid interview configuration values." });
  }
  if (mode !== "live") return res.status(400).json({ error: "New interviews require live AI." });
  if (hrQuestionIndex !== null && (interviewType !== "HR" || !Number.isInteger(hrQuestionIndex) ||
      hrQuestionIndex < 0 || hrQuestionIndex >= HR_QUESTIONS.length))
    return res.status(400).json({ error: "Invalid HR question selection." });
  if (!isGeminiReady()) return res.status(503).json({ error: "Live Gemini is unavailable. Verify the connection and retry." });

  let client;
  try {
    client = await pool.connect();
    const generatedQuestion = hrQuestionIndex !== null ? HR_QUESTIONS[hrQuestionIndex] : await generateOpeningQuestion({
      companyName, jobRole, experienceLevel, interviewType, difficulty, mode,
    });
    await client.query("BEGIN");
    const sessionRes = await client.query(
      `INSERT INTO interview_sessions (
        user_id, company_id, company_name, job_role, experience_level,
        interview_type, difficulty, current_difficulty, status, summary
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$7,'active',$8::jsonb)
      RETURNING *`,
      [
        req.user.id,
        typeof companyId === "string" && UUID_RE.test(companyId) ? companyId : null,
        companyName.trim(),
        jobRole.trim(),
        experienceLevel,
        interviewType,
        difficulty,
        JSON.stringify({ mode }),
      ]
    );
    const session = sessionRes.rows[0];
    const firstQ = generatedQuestion;

    const turnRes = await client.query(
      `INSERT INTO interview_turns (
        session_id, turn_index, category, difficulty, question
      ) VALUES ($1, 1, $2, $3, $4)
      RETURNING *`,
      [session.id, interviewType === "HR" ? "HR" : interviewType, difficulty, firstQ]
    );

    await client.query("COMMIT");
    return res.status(201).json({ session, turns: [turnRes.rows[0]], hrBank: HR_QUESTIONS });
  } catch (err) {
    if (client) {
      try { await client.query("ROLLBACK"); } catch (_) {}
    }
    if (err instanceof GeminiUnavailable) return res.status(503).json({ error: err.message });
    console.error("Create session error:", err);
    return res.status(500).json({ error: "Failed to start interview session." });
  } finally {
    client?.release();
  }
});

router.get("/sessions/:id", async (req, res) => {
  if (!UUID_RE.test(req.params.id)) {
    return res.status(400).json({ error: "Invalid session ID." });
  }
  try {
    const sessionRes = await pool.query(
      `SELECT * FROM interview_sessions WHERE id = $1 AND user_id = $2`,
      [req.params.id, req.user.id]
    );
    if (!sessionRes.rows.length) return res.status(404).json({ error: "Session not found." });
    const turnsRes = await pool.query(
      `SELECT * FROM interview_turns WHERE session_id = $1 ORDER BY turn_index ASC`,
      [req.params.id]
    );
    return res.json({ session: sessionRes.rows[0], turns: turnsRes.rows, hrBank: HR_QUESTIONS });
  } catch (err) {
    console.error("Get session error:", err);
    return res.status(500).json({ error: "Failed to fetch interview session." });
  }
});

router.post("/sessions/:id/answer", async (req, res) => {
  const { turnId, answerText, answerMode = "text", speakingMetrics = null } = req.body || {};
  if (!UUID_RE.test(req.params.id)) {
    return res.status(400).json({ error: "Invalid session ID." });
  }
  if (typeof turnId !== "string" || !UUID_RE.test(turnId)) {
    return res.status(400).json({ error: "Valid turnId is required." });
  }
  if (!isNonEmptyString(answerText, 8000)) {
    return res.status(400).json({ error: "Answer text is required." });
  }

  let client;
  let inTx = false;
  try {
    client = await pool.connect();
    await client.query("BEGIN");
    inTx = true;

    const sessionRes = await client.query(
      `SELECT * FROM interview_sessions WHERE id = $1 AND user_id = $2 FOR UPDATE`,
      [req.params.id, req.user.id]
    );
    if (!sessionRes.rows.length) {
      await client.query("ROLLBACK");
      inTx = false;
      return res.status(404).json({ error: "Session not found." });
    }
    const session = sessionRes.rows[0];
    if (session.summary?.mode !== "live") {
      await client.query("ROLLBACK");
      inTx = false;
      return res.status(409).json({ error: "This legacy session is read-only. Start a new live interview." });
    }
    if (session.status === "completed") {
      await client.query("ROLLBACK");
      inTx = false;
      return res.status(409).json({ error: "Interview session is already completed." });
    }

    const turnsRes = await client.query(
      `SELECT * FROM interview_turns WHERE session_id = $1 ORDER BY turn_index ASC FOR UPDATE`,
      [session.id]
    );
    const currentTurn = turnsRes.rows.find((t) => t.id === turnId);
    if (!currentTurn) {
      await client.query("ROLLBACK");
      inTx = false;
      return res.status(404).json({ error: "Interview turn not found in session." });
    }

    if (currentTurn.answer_text !== null || currentTurn.evaluation !== null) {
      await client.query("ROLLBACK");
      inTx = false;
      return res.status(409).json({ error: "This interview turn has already been answered." });
    }

    const existingNextTurn = turnsRes.rows.find((t) => t.turn_index === currentTurn.turn_index + 1);
    if (existingNextTurn) {
      await client.query("ROLLBACK");
      inTx = false;
      return res.status(409).json({ error: "Next question for this turn already exists." });
    }

    const evaluation = await evaluateInterviewTurn({
      mode: "live",
      companyName: session.company_name,
      jobRole: session.job_role,
      experienceLevel: session.experience_level,
      interviewType: session.interview_type,
      currentDifficulty: session.current_difficulty,
      history: turnsRes.rows.map((t) => ({ q: t.question, a: t.answer_text, score: t.evaluation?.score })),
      question: currentTurn.question,
      answer: answerText.trim(),
    });

    const updatedTurnRes = await client.query(
      `UPDATE interview_turns
       SET answer_text = $1, answer_mode = $2, evaluation = $3::jsonb, speaking_metrics = $4::jsonb
       WHERE id = $5 AND session_id = $6 AND answer_text IS NULL
       RETURNING *`,
      [
        answerText.trim(),
        answerMode === "voice" ? "voice" : "text",
        JSON.stringify(evaluation),
        JSON.stringify(speakingMetrics),
        currentTurn.id,
        session.id,
      ]
    );
    if (!updatedTurnRes.rows.length) {
      await client.query("ROLLBACK");
      inTx = false;
      return res.status(409).json({ error: "Duplicate answer submission rejected." });
    }

    const nextDiff = ALLOWED_DIFF.has(evaluation.nextDifficulty)
      ? evaluation.nextDifficulty
      : session.current_difficulty;

    const maxIndex = turnsRes.rows.reduce((m, t) => Math.max(m, Number(t.turn_index) || 0), 0);
    const nextIndex = maxIndex + 1;
    let nextCategory = "Follow-up";
    let nextQuestion = evaluation.followUpQuestion;

    if (session.interview_type === "HR" && nextIndex <= HR_QUESTIONS.length) {
      nextCategory = "HR";
    }

    const nextTurnRes = session.interview_type === "HR" && nextIndex > HR_QUESTIONS.length
      ? { rows: [] }
      : await client.query(
      `INSERT INTO interview_turns (session_id, turn_index, category, difficulty, question)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [session.id, nextIndex, nextCategory, nextDiff, nextQuestion]
    );

    const updatedTurns = await client.query(
      `SELECT * FROM interview_turns WHERE session_id = $1 ORDER BY turn_index ASC`,
      [session.id]
    );
    const scores = updatedTurns.rows
      .map((t) => t.evaluation?.score)
      .filter((n) => typeof n === "number" && Number.isFinite(n) && n >= 0 && n <= 10);
    const avgScore = scores.length ? Number((scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(2)) : null;

    await client.query(
      `UPDATE interview_sessions
       SET current_difficulty = $1, overall_score = $2, updated_at = NOW()
       WHERE id = $3 AND user_id = $4`,
      [nextDiff, avgScore, session.id, req.user.id]
    );

    await client.query("COMMIT");
    inTx = false;

    return res.json({
      evaluation,
      nextTurn: nextTurnRes.rows[0] || null,
      turns: updatedTurns.rows,
      currentDifficulty: nextDiff,
      overallScore: avgScore,
    });
  } catch (err) {
    if (inTx) {
      try { await client.query("ROLLBACK"); } catch (_) {}
    }
    if (err?.code === "23505") {
      return res.status(409).json({ error: "Duplicate turn detected; request conflicted." });
    }
    if (err instanceof GeminiUnavailable) return res.status(503).json({ error: err.message });
    console.error("Answer evaluation error:", err);
    return res.status(500).json({ error: "Failed to save and evaluate answer." });
  } finally {
    client?.release();
  }
});

router.post("/sessions/:id/complete", async (req, res) => {
  if (!UUID_RE.test(req.params.id)) {
    return res.status(400).json({ error: "Invalid session ID." });
  }
  let client;
  let inTx = false;
  try {
    client = await pool.connect();
    await client.query("BEGIN");
    inTx = true;
    const sessionRes = await client.query(
      `SELECT * FROM interview_sessions WHERE id = $1 AND user_id = $2 FOR UPDATE`,
      [req.params.id, req.user.id]
    );
    if (!sessionRes.rows.length) {
      await client.query("ROLLBACK");
      inTx = false;
      return res.status(404).json({ error: "Session not found." });
    }
    const session = sessionRes.rows[0];

    if (session.summary?.mode !== "live") {
      await client.query("ROLLBACK");
      inTx = false;
      return res.status(409).json({ error: "This legacy session is read-only. Start a new live interview." });
    }
    const turnsRes = await client.query(
      `SELECT * FROM interview_turns WHERE session_id = $1 ORDER BY turn_index ASC`,
      [session.id]
    );

    const answeredTurns = turnsRes.rows.filter(
      (t) => typeof t.answer_text === "string" && t.answer_text.trim().length > 0 && t.evaluation !== null
    );
    if (answeredTurns.length === 0) {
      await client.query("ROLLBACK");
      inTx = false;
      return res.status(400).json({
        error: "Cannot generate final interview report before answering at least one required question.",
      });
    }

    if (session.interview_type === "HR") {
      const answeredIndices = new Set(answeredTurns.map((t) => Number(t.turn_index)));
      const missingHrIndices = [];
      for (let i = 1; i <= HR_QUESTIONS.length; i += 1) {
        if (!answeredIndices.has(i)) missingHrIndices.push(i);
      }
      if (missingHrIndices.length > 0) {
        await client.query("ROLLBACK");
        inTx = false;
        return res.status(400).json({
          error: `Cannot generate HR final report while required questions remain unanswered (missing turns: ${missingHrIndices.join(", ")}).`,
        });
      }
    }

    const report = await generateFinalReport({ session, turns: turnsRes.rows });

    const updatedRes = await client.query(
      `UPDATE interview_sessions
       SET status = 'completed',
           overall_score = $1,
           report_json = $2::jsonb,
           completed_at = COALESCE(completed_at, NOW()),
           updated_at = NOW()
       WHERE id = $3 AND user_id = $4
       RETURNING *`,
      [report.overallScore, JSON.stringify(report), session.id, req.user.id]
    );

    await client.query("COMMIT");
    inTx = false;
    return res.json({ session: updatedRes.rows[0], report, turns: turnsRes.rows });
  } catch (err) {
    if (inTx) {
      try { await client.query("ROLLBACK"); } catch (_) {}
    }
    if (err instanceof GeminiUnavailable) return res.status(503).json({ error: err.message });
    console.error("Complete interview error:", err);
    return res.status(500).json({ error: "Failed to generate final interview report." });
  } finally {
    client?.release();
  }
});

export default router;
