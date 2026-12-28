import { Router } from "express";
import { pool } from "../db.js";
import { researchCompanyWithGrounding, summarizePublicOverview } from "../services/geminiService.js";
import { isGeminiReady } from "../runtimeMode.js";
import { isNonEmptyString } from "../middleware/validate.js";
import { requireAuth } from "../middleware/auth.js";
import { searchPublicCompanies, publicCompanyFacts, PublicSourceError, rankCompanyMatches } from "../services/publicCompanyResearch.js";

const router = Router();

router.get("/suggestions", async (req, res) => {
  const q = String(req.query.q || "").trim();
  if (!q || q.length > 120) return res.json({ suggestions: [] });

  try {
    const { rows } = await pool.query(
      `SELECT id, name, industry, headquarters, website, data_status
       FROM companies
       WHERE name ILIKE $1 OR query_key ILIKE $1
       ORDER BY researched_at DESC
       LIMIT 8`,
      [`%${q}%`]
    );
    return res.json({ suggestions: rows });
  } catch (err) {
    console.error("Suggestions DB error:", err);
    return res.status(503).json({ error: "Database unavailable for suggestions." });
  }
});

router.get("/search", async (req, res) => {
  const query = String(req.query.q || "").trim();
  if (!isNonEmptyString(query, 150)) return res.status(400).json({ error: "Enter a company name." });
  const key = "public:" + query.toLowerCase().replace(/\s+/g, " ");
  try {
    let candidates;
    const cached = req.query.refresh === "true" ? { rows: [] } : await pool.query(
      "SELECT citations FROM companies WHERE query_key = $1 AND expires_at > NOW()", [key]
    );
    // Cache the selected profile separately from the search results.
    candidates = cached.rows[0]?.citations?.[0]?.candidates;
    if (!Array.isArray(candidates) || !candidates.length) candidates = await searchPublicCompanies(query);
    if (!candidates.length) return res.status(404).json({ error: "No public source results found. Try a more specific company name." });
    candidates = rankCompanyMatches(query, candidates);
    const selected = req.query.pageId
      ? candidates.find((item) => String(item.pageId) === String(req.query.pageId))
      : candidates[0];
    if (!selected) return res.status(404).json({ error: "Selected source was not found." });
    const profileKey = key + ":" + selected.pageId;
    const existing = await pool.query("SELECT * FROM companies WHERE query_key=$1 AND expires_at>NOW()", [profileKey]);
    if (existing.rows.length && req.query.refresh !== "true") {
      return res.json({ company: existing.rows[0], candidates, cached: true });
    }
    const facts = await publicCompanyFacts(selected.wikidataId);
    const citations = [{ title: "Wikipedia", uri: selected.url, candidates }];
    if (facts) citations.push({ title: "Wikidata", uri: facts.sourceUrl });
    const { rows } = await pool.query(
      `INSERT INTO companies (query_key, name, business_model, citations, website, headquarters, industry, products_services, data_status, researched_at, expires_at)
       VALUES ($1,$2,$3,$4::jsonb,$5,$6,$7,$8::jsonb,'public-source',NOW(),NOW()+INTERVAL '7 days')
       ON CONFLICT (query_key) DO UPDATE SET name=EXCLUDED.name, business_model=EXCLUDED.business_model,
       website=EXCLUDED.website, headquarters=EXCLUDED.headquarters, industry=EXCLUDED.industry,
       products_services=EXCLUDED.products_services,
       citations=EXCLUDED.citations, data_status=EXCLUDED.data_status, researched_at=NOW(),
       expires_at=NOW()+INTERVAL '7 days' RETURNING *`,
      [profileKey, selected.name, selected.overview, JSON.stringify(citations), facts?.website || null,
       facts?.headquarters.join(", ") || null, facts?.industries.join(", ") || null, JSON.stringify(facts?.products || [])]
    );
    // Store a short-lived lookup entry to avoid repeating public searches.
    await pool.query(
      `INSERT INTO companies (query_key, name, citations, data_status, expires_at)
       VALUES ($1,$2,$3::jsonb,'search-cache',NOW()+INTERVAL '7 days')
       ON CONFLICT (query_key) DO UPDATE SET citations=EXCLUDED.citations, expires_at=EXCLUDED.expires_at`,
      [key, query, JSON.stringify(citations)]
    );
    return res.json({ company: rows[0], candidates, cached: Boolean(cached.rows.length) });
  } catch (error) {
    if (error instanceof PublicSourceError) return res.status(502).json({ error: error.message });
    return res.status(503).json({ error: "PostgreSQL could not save or load company research. Check the database service and retry." });
  }
});

router.get("/history", requireAuth, async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT c.id, c.name, c.query_key, h.searched_at FROM company_search_history h
       JOIN companies c ON c.id=h.company_id WHERE h.user_id=$1 ORDER BY h.searched_at DESC LIMIT 50`, [req.user.id]
    );
    res.json({ history: rows });
  } catch { res.status(503).json({ error: "Company history is unavailable. Check the company-history migration." }); }
});

router.post("/history", requireAuth, async (req, res) => {
  const id = String(req.body?.companyId || "");
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id))
    return res.status(400).json({ error: "Invalid company." });
  try {
    await pool.query(
      `INSERT INTO company_search_history (user_id, company_id)
       SELECT $1,id FROM companies WHERE id=$2 AND data_status <> 'search-cache'
       ON CONFLICT (user_id,company_id) DO UPDATE SET searched_at=NOW()`, [req.user.id, id]
    );
    res.json({ ok: true });
  } catch { res.status(503).json({ error: "Could not save company history." }); }
});

router.delete("/history", requireAuth, async (req, res) => {
  try {
    await pool.query("DELETE FROM company_search_history WHERE user_id=$1", [req.user.id]);
    res.json({ ok: true });
  } catch { res.status(503).json({ error: "Could not clear company history." }); }
});

router.get("/history/:id", requireAuth, async (req, res) => {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(req.params.id))
    return res.status(400).json({ error: "Invalid company." });
  try {
    const { rows } = await pool.query(
      `SELECT c.* FROM company_search_history h JOIN companies c ON c.id=h.company_id
       WHERE h.user_id=$1 AND c.id=$2`, [req.user.id, req.params.id]
    );
    if (!rows.length) return res.status(404).json({ error: "Saved company not found." });
    res.json({ company: rows[0] });
  } catch { res.status(503).json({ error: "Could not open company history." }); }
});

router.post("/summarize", requireAuth, async (req, res) => {
  if (!isGeminiReady()) return res.status(503).json({ error: "Live Gemini is unavailable. Verify the connection and retry." });
  const id = String(req.body?.companyId || "");
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id))
    return res.status(400).json({ error: "Invalid company." });
  try {
    const { rows } = await pool.query("SELECT business_model FROM companies WHERE id=$1 AND data_status='public-source'", [id]);
    if (!rows[0]?.business_model) return res.status(404).json({ error: "Public overview not found." });
    const summary = await summarizePublicOverview(rows[0].business_model);
    res.json({ summary, mode: "ai-summary" });
  } catch { res.status(503).json({ error: "Gemini summary unavailable." }); }
});

router.get("/ai-search", async (req, res) => {
  const rawQuery = String(req.query.q || "").trim();
  const forceRefresh = req.query.refresh === "true";
  if (!isNonEmptyString(rawQuery, 150)) {
    return res.status(400).json({ error: "Company name must be between 1 and 150 characters." });
  }

  const queryKey = rawQuery.toLowerCase().replace(/\s+/g, " ");

  try {
    if (!forceRefresh) {
      const cached = await pool.query(
        `SELECT * FROM companies WHERE query_key = $1 AND expires_at > NOW() AND data_status = 'grounded'`,
        [queryKey]
      );
      if (cached.rows.length) {
        return res.json({ company: cached.rows[0], cached: true });
      }
    }

    const data = await researchCompanyWithGrounding(rawQuery);
    const dataStatus = !data.foundReliableInfo
      ? "unverified"
      : data.citations?.length
      ? "grounded"
      : "partial";

    if (dataStatus !== "grounded") {
      return res.status(503).json({
        error: data.statusMessage || "Reliable sources could not be verified for this company. Please try again.",
      });
    }

    const { rows } = await pool.query(
      `INSERT INTO companies (
        query_key, name, legal_name, website, headquarters, industry,
        business_model, products_services, similar_companies, job_roles,
        required_skills, prep_topics, interview_process, reported_questions,
        roadmap, citations, data_status, researched_at, expires_at
      ) VALUES (
        $1,$2,$3,$4,$5,$6,$7,$8::jsonb,$9::jsonb,$10::jsonb,
        $11::jsonb,$12::jsonb,$13,$14::jsonb,$15::jsonb,$16::jsonb,$17,
        NOW(), NOW() + INTERVAL '14 days'
      )
      ON CONFLICT (query_key) DO UPDATE SET
        name = EXCLUDED.name,
        legal_name = EXCLUDED.legal_name,
        website = EXCLUDED.website,
        headquarters = EXCLUDED.headquarters,
        industry = EXCLUDED.industry,
        business_model = EXCLUDED.business_model,
        products_services = EXCLUDED.products_services,
        similar_companies = EXCLUDED.similar_companies,
        job_roles = EXCLUDED.job_roles,
        required_skills = EXCLUDED.required_skills,
        prep_topics = EXCLUDED.prep_topics,
        interview_process = EXCLUDED.interview_process,
        reported_questions = EXCLUDED.reported_questions,
        roadmap = EXCLUDED.roadmap,
        citations = EXCLUDED.citations,
        data_status = EXCLUDED.data_status,
        researched_at = NOW(),
        expires_at = NOW() + INTERVAL '14 days'
      RETURNING *`,
      [
        queryKey,
        data.name || rawQuery,
        data.legalName || null,
        data.website || null,
        data.headquarters || null,
        data.industry || null,
        data.businessModel || null,
        JSON.stringify(data.productsServices || []),
        JSON.stringify(data.similarCompanies || []),
        JSON.stringify(data.jobRoles || []),
        JSON.stringify(data.requiredSkills || []),
        JSON.stringify(data.prepTopics || []),
        data.interviewProcess || data.statusMessage || null,
        JSON.stringify(data.reportedQuestions || []),
        JSON.stringify(data.roadmap || []),
        JSON.stringify(data.citations || []),
        dataStatus,
      ]
    );

    return res.json({ company: rows[0], cached: false });
  } catch (err) {
    console.error("Company search error:", err);
    return res.status(502).json({
      error: "Reliable company information could not be retrieved right now.",
    });
  }
});

export default router;
