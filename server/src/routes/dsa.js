import { Router } from "express";
import { pool } from "../db.js";
import { DSA_PROBLEMS, DSA_TOPICS } from "../data/dsaBank.js";
import { PRACTICE_VARIANTS, VARIANT_TOPICS } from "../data/practiceVariants.js";
import { reviewDsaCode, GeminiUnavailable } from "../services/geminiService.js";
import { requireAuth } from "../middleware/auth.js";
import { hasFreeExecutionProvider } from "../runtimeMode.js";

const router = Router();
const LANG_MAP = { python: 71, javascript: 63, cpp: 54, java: 62, c: 50 };
const ALL_PROBLEMS = [...DSA_PROBLEMS, ...PRACTICE_VARIANTS];
const EXTRA_STARTERS = {
  cpp: "#include <iostream>\n#include <string>\nusing namespace std;\nint main() {\n  // Read standard input and print the result.\n  return 0;\n}\n",
  java: "import java.util.*;\npublic class Main {\n  public static void main(String[] args) {\n    Scanner input = new Scanner(System.in);\n    // Read input and print the result.\n  }\n}\n",
  c: "#include <stdio.h>\nint main(void) {\n  // Read standard input and print the result.\n  return 0;\n}\n",
};
const POLL_INTERVAL_MS = 400;
const MAX_POLL_ATTEMPTS = 20;
const REQUEST_TIMEOUT_MS = 10000;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

router.post("/review", requireAuth, async (req, res) => {
  const { slug, language, sourceCode } = req.body || {};
  const problem = ALL_PROBLEMS.find(p => p.slug === slug);
  if (!problem || !Object.hasOwn(LANG_MAP, language) || typeof sourceCode !== "string" ||
      !sourceCode.trim() || sourceCode.length > 50000)
    return res.status(400).json({ error: "Invalid review input." });
  try { res.json(await reviewDsaCode({ problem, language, sourceCode, verdict: "Not executed" })); }
  catch (err) { res.status(503).json({ error: err instanceof GeminiUnavailable ? err.message : "Review unavailable." }); }
});

function outputsMatch(actual, expected) {
  if (actual === expected) return true;
  try { return JSON.stringify(JSON.parse(actual)) === JSON.stringify(JSON.parse(expected)); }
  catch { return false; }
}

async function fetchWithTimeout(url, options = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function pollJudge0Submission(judgeUrl, token, headers) {
  let latest = null;
  for (let attempt = 0; attempt < MAX_POLL_ATTEMPTS; attempt += 1) {
    const r = await fetchWithTimeout(
      `${judgeUrl}/submissions/${encodeURIComponent(token)}?base64_encoded=false`,
      { method: "GET", headers }
    );
    if (!r.ok) {
      return { ok: false, statusCode: r.status, data: null };
    }
    latest = await r.json();
    const statusId = latest?.status?.id;
    if (statusId !== 1 && statusId !== 2) {
      return { ok: true, statusCode: r.status, data: latest };
    }
    await sleep(POLL_INTERVAL_MS);
  }
  return {
    ok: true,
    statusCode: 200,
    data: {
      ...(latest || {}),
      status: { id: 2, description: "In Queue / Processing Timeout" },
    },
  };
}

router.get("/problems", (req, res) => {
  const topic = req.query.topic;
  const problems = topic && topic !== "All"
    ? ALL_PROBLEMS.filter((p) => p.topic === topic)
    : ALL_PROBLEMS;
  return res.json({ topics: [...new Set([...DSA_TOPICS, ...VARIANT_TOPICS])],
    problems: problems.map(p => ({ ...p, starterCode: { ...EXTRA_STARTERS, ...p.starterCode }, testCases: undefined })) });
});

router.get("/submissions", requireAuth, async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT id, problem_slug, topic, language, verdict, runtime_ms, memory_kb, created_at
       FROM dsa_submissions
       WHERE user_id = $1
       ORDER BY created_at DESC
       LIMIT 30`,
      [req.user.id]
    );
    return res.json({ submissions: rows });
  } catch (err) {
    console.error("DSA submissions error:", err);
    return res.status(500).json({ error: "Failed to load submissions." });
  }
});

router.get("/progress", requireAuth, async (req, res) => {
  try {
    const { rows } = await pool.query(
      "SELECT problem_slug, company_id, language, attempts, self_reported_solved, completed_at, updated_at FROM dsa_practice_progress WHERE user_id=$1",
      [req.user.id]
    );
    const companies = await pool.query(
      "SELECT company_id, problem_slug, attempts, self_reported_solved, completed_at FROM dsa_company_progress WHERE user_id=$1",
      [req.user.id]
    );
    const accepted = await pool.query(
      "SELECT DISTINCT problem_slug FROM dsa_submissions WHERE user_id=$1 AND verdict='Accepted'", [req.user.id]
    );
    const solved = new Set([...rows.filter(r => r.self_reported_solved).map(r => r.problem_slug),
      ...accepted.rows.map(r => r.problem_slug)]);
    const byTopic = {}, byDifficulty = {};
    for (const problem of ALL_PROBLEMS) {
      for (const [group, key] of [[byTopic, problem.topic], [byDifficulty, problem.difficulty]]) {
        if (!group[key]) group[key] = { total: 0, solved: 0 };
        group[key].total++;
        if (solved.has(problem.slug)) group[key].solved++;
      }
    }
    res.json({ progress: rows, companyProgress: companies.rows, stats: { byTopic, byDifficulty, solved: solved.size } });
  } catch { res.status(503).json({ error: "Practice progress unavailable. Check the practice-progress migration." }); }
});

router.post("/progress", requireAuth, async (req, res) => {
  const { slug, language, solved = false, companyId = null } = req.body || {};
  if (!ALL_PROBLEMS.some(p => p.slug === slug) || !Object.hasOwn(LANG_MAP, language) ||
      (companyId && !UUID_RE.test(String(companyId))) || typeof solved !== "boolean")
    return res.status(400).json({ error: "Invalid practice entry." });
  let client;
  try {
    client = await pool.connect();
    await client.query("BEGIN");
    const { rows } = await client.query(
      `INSERT INTO dsa_practice_progress (user_id,problem_slug,company_id,language,self_reported_solved,completed_at)
       VALUES ($1,$2,$3,$4,$5,CASE WHEN $5 THEN NOW() ELSE NULL END)
       ON CONFLICT (user_id,problem_slug) DO UPDATE SET
       company_id=EXCLUDED.company_id, language=EXCLUDED.language, attempts=dsa_practice_progress.attempts+1,
       self_reported_solved=dsa_practice_progress.self_reported_solved OR EXCLUDED.self_reported_solved,
       completed_at=COALESCE(dsa_practice_progress.completed_at,EXCLUDED.completed_at), updated_at=NOW()
       RETURNING problem_slug,company_id,language,attempts,self_reported_solved,completed_at,updated_at`,
      [req.user.id, slug, companyId, language, solved]
    );
    if (companyId) await client.query(
      `INSERT INTO dsa_company_progress (user_id,company_id,problem_slug,self_reported_solved,completed_at)
       VALUES ($1,$2,$3,$4,CASE WHEN $4 THEN NOW() ELSE NULL END)
       ON CONFLICT (user_id,company_id,problem_slug) DO UPDATE SET
       attempts=dsa_company_progress.attempts+1,
       self_reported_solved=dsa_company_progress.self_reported_solved OR EXCLUDED.self_reported_solved,
       completed_at=COALESCE(dsa_company_progress.completed_at,EXCLUDED.completed_at), updated_at=NOW()`,
      [req.user.id, companyId, slug, solved]
    );
    await client.query("COMMIT");
    res.json({ progress: rows[0] });
  } catch {
    if (client) await client.query("ROLLBACK");
    res.status(503).json({ error: "Could not save practice progress." });
  } finally { client?.release(); }
});

router.post("/submit", requireAuth, async (req, res) => {
  if (!hasFreeExecutionProvider()) {
    return res.status(503).json({
      error: "No confirmed free execution provider is configured. No Judge0 request was made.",
    });
  }
  const { slug, language, sourceCode, sessionId = null } = req.body || {};
  if (!Object.prototype.hasOwnProperty.call(LANG_MAP, language)) {
    return res.status(400).json({ error: "Unsupported language." });
  }
  if (typeof sourceCode !== "string" || !sourceCode.trim() || sourceCode.length > 50000) {
    return res.status(400).json({ error: "Submitted code must be non-empty and under 50KB." });
  }

  let validatedSessionId = null;
  if (sessionId !== null && sessionId !== undefined && sessionId !== "") {
    if (typeof sessionId !== "string" || !UUID_RE.test(sessionId)) {
      return res.status(400).json({ error: "Invalid sessionId format." });
    }
    const sessionRes = await pool.query(
      `SELECT id, status FROM interview_sessions WHERE id = $1 AND user_id = $2`,
      [sessionId, req.user.id]
    );
    if (!sessionRes.rows.length) {
      return res.status(404).json({ error: "Interview session not found for current user." });
    }
    if (sessionRes.rows[0].status === "completed") {
      return res.status(409).json({ error: "Cannot submit DSA solution to a completed interview session." });
    }
    validatedSessionId = sessionRes.rows[0].id;
  }

  const problem = ALL_PROBLEMS.find((p) => p.slug === slug);
  if (!problem) return res.status(404).json({ error: "Problem not found." });

  const judgeUrl = process.env.JUDGE0_URL;
  if (!judgeUrl) {
    return res.status(503).json({
      error: "Code sandbox is not configured (JUDGE0_URL missing). Code was not executed on the server.",
    });
  }

  const authHeaders = {
    "Content-Type": "application/json",
    ...(process.env.JUDGE0_KEY ? { "X-Auth-Token": process.env.JUDGE0_KEY } : {}),
  };

  const results = [];
  let verdict = "Accepted";
  let hasFailure = false;
  let hasPending = false;

  try {
    for (const tc of problem.testCases) {
      const r = await fetchWithTimeout(`${judgeUrl}/submissions?wait=true&base64_encoded=false`, {
        method: "POST",
        headers: authHeaders,
        body: JSON.stringify({
          language_id: LANG_MAP[language],
          source_code: sourceCode,
          stdin: tc.stdin.replace(/\\n/g, "\n"),
          cpu_time_limit: 2,
          memory_limit: 128000,
        }),
      });

      if (!r.ok) {
        hasFailure = true;
        verdict = "Sandbox Error";
        results.push({ expected: tc.expected, actual: null, passed: false, status: `HTTP ${r.status}` });
        break;
      }

      let data = await r.json();
      const statusId = data?.status?.id;
      if ((statusId === 1 || statusId === 2) && data?.token) {
        const polled = await pollJudge0Submission(judgeUrl, data.token, authHeaders);
        if (!polled.ok) {
          hasFailure = true;
          verdict = "Sandbox Error";
          results.push({ expected: tc.expected, actual: null, passed: false, status: `Poll HTTP ${polled.statusCode}` });
          break;
        }
        data = polled.data;
      }

      const finalStatusId = data?.status?.id;
      const statusDesc = data?.status?.description || "Unknown";
      const compileOutput = (data?.compile_output || "").trim();
      const stderr = (data?.stderr || "").trim();
      const actual = (data?.stdout || "").trim();
      const expected = tc.expected.trim();

      if (finalStatusId === 1 || finalStatusId === 2) {
        hasFailure = true;
        hasPending = true;
        verdict = "Pending / Timeout";
        results.push({
          expected,
          actual: null,
          passed: false,
          status: statusDesc,
          time: data?.time,
          memory: data?.memory,
        });
        break;
      }

      if (finalStatusId === 6) {
        hasFailure = true;
        verdict = "Compilation Error";
        results.push({
          expected,
          actual: null,
          passed: false,
          status: statusDesc,
          compileOutput,
          time: data?.time,
          memory: data?.memory,
        });
        break;
      }

      if (finalStatusId === 5) {
        hasFailure = true;
        verdict = "Time Limit Exceeded";
        results.push({
          expected,
          actual: null,
          passed: false,
          status: statusDesc,
          stderr,
          time: data?.time,
          memory: data?.memory,
        });
        break;
      }

      if (finalStatusId !== 3) {
        hasFailure = true;
        verdict = statusDesc;
        results.push({
          expected,
          actual: actual || null,
          passed: false,
          status: statusDesc,
          stderr,
          time: data?.time,
          memory: data?.memory,
        });
        continue;
      }

      const passed = outputsMatch(actual, expected);
      results.push({
        expected,
        actual,
        passed,
        status: passed ? "Accepted" : "Wrong Answer",
        time: data?.time,
        memory: data?.memory,
      });

      if (!passed) {
        hasFailure = true;
        if (verdict === "Accepted") verdict = "Wrong Answer";
      }
    }
  } catch (err) {
    const isTimeout = err?.name === "AbortError" || err?.name === "TimeoutError";
    console.error("Judge0 execution error:", err);
    return res.status(isTimeout ? 504 : 502).json({
      error: isTimeout ? "Sandbox execution timed out." : "External sandbox execution failed.",
    });
  }

  if ((hasFailure || hasPending) && verdict === "Accepted") {
    verdict = hasPending ? "Pending / Timeout" : "Wrong Answer";
  }

  // AI review is a separate, explicitly requested action.
  const aiReview = null;
  const reviewError = null;
  const times = results.map((r) => Number(r.time)).filter((n) => !Number.isNaN(n));
  const mems = results.map((r) => Number(r.memory)).filter((n) => !Number.isNaN(n));
  const runtimeMs = times.length ? Math.round(Math.max(...times) * 1000) : null;
  const memoryKb = mems.length ? Math.round(Math.max(...mems)) : null;

  try {
    await pool.query(
      `INSERT INTO dsa_submissions (user_id, session_id, problem_slug, topic, language, source_code, verdict, runtime_ms, memory_kb, ai_review)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10::jsonb)`,
      [req.user.id, validatedSessionId, problem.slug, problem.topic, language, sourceCode, verdict, runtimeMs, memoryKb, JSON.stringify(aiReview)]
    );
  } catch (err) {
    console.error("DSA save error:", err);
    return res.status(500).json({
      error: "Code execution finished, but the submission could not be saved to your history. Please retry.",
      execution: { verdict, results },
      reviewError,
    });
  }

  return res.json({ verdict, results, aiReview, ...(reviewError ? { reviewError } : {}) });
});

export default router;
