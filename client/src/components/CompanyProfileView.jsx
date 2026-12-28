import React, { useState } from "react";
import { apiPost } from "../api";
import { ExternalLink, ShieldAlert, CheckCircle2, ArrowRight, RefreshCw } from "lucide-react";

export default function CompanyProfileView({ company, loading, error, onRefresh, onConfigure, allowSummary = false }) {
  const [summary, setSummary] = useState(null);
  const [summaryError, setSummaryError] = useState("");
  const [summarizing, setSummarizing] = useState(false);
  async function summarize() {
    if (!window.confirm("This may use paid Gemini API credits. Continue with this summary?")) return;
    setSummarizing(true);
    setSummaryError("");
    try {
      const data = await apiPost("/api/companies/summarize", { companyId: company.id });
      setSummary({ id: company.id, text: data.summary });
    } catch (err) { setSummaryError(err.message); }
    finally { setSummarizing(false); }
  }
  if (loading) {
    return <div role="status" className="rounded-2xl border border-slate-800 bg-slate-900/60 p-8 text-slate-300">Loading company sources...</div>;
  }
  if (error) {
    return <div role="alert" className="rounded-2xl border border-rose-500/30 bg-rose-950/30 p-6 text-rose-200">{error}</div>;
  }
  if (!company) {
    return <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 text-sm text-slate-300">Search above to open a company profile when sourced information is available.</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-slate-800 bg-slate-900/70 p-6">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-2xl font-bold text-white">{company.name}</h2>
            <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs ${
              company.data_status === "grounded"
                ? "bg-emerald-500/15 text-emerald-300"
                : "bg-amber-500/15 text-amber-300"
            }`}>
              {company.data_status === "grounded" ? <CheckCircle2 className="h-3.5 w-3.5" /> : <ShieldAlert className="h-3.5 w-3.5" />}
              {company.data_status === "grounded" ? "Source-Grounded" : company.data_status === "public-source" ? "Public source" : "Unverified / Limited Data"}
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-400">
            Legal Name: {company.legal_name || "Not verified"} • Industry: {company.industry || "Not verified"} • HQ: {company.headquarters || "Not verified"}
          </p>
          {company.website && (
            <a href={company.website} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1 text-sm text-blue-400 hover:underline">
              Official Website <ExternalLink className="h-3.5 w-3.5" />
            </a>
          )}
        </div>

        <div className="flex gap-3">
          <button onClick={onRefresh} className="inline-flex items-center gap-2 rounded-xl border border-slate-700 px-4 py-2 text-sm text-slate-200 hover:bg-slate-800">
            <RefreshCw className="h-4 w-4" /> Re-verify
          </button>
          <button onClick={onConfigure} className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 px-4 py-2 text-sm font-medium text-white">
            Configure Interview <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {company.data_status === "public-source" && <p className="text-sm text-slate-400">
        Wikipedia overview and available Wikidata facts · Retrieved {new Date(company.researched_at).toLocaleDateString()}. Technology stacks and interview experiences are shown only when verified.
        {" "}<a className="text-blue-300 underline" href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noreferrer">CC BY-SA</a>
      </p>}
      {allowSummary && company.data_status === "public-source" && <div className="space-y-2">
        <button disabled={summarizing} onClick={summarize} className="rounded-lg bg-slate-800 px-3 py-2 text-sm">
          {summarizing ? "Summarizing…" : "Gemini summary (may cost credits)"}
        </button>
        {summaryError && <p role="alert" className="text-sm text-rose-300">{summaryError}</p>}
        {summary?.id === company.id && <p className="text-sm text-slate-300">AI-generated summary · {summary.text}</p>}
      </div>}
      {!["grounded", "public-source"].includes(company.data_status) && (
        <div className="rounded-2xl border border-amber-500/30 bg-amber-950/25 p-4 text-sm text-amber-200">
          Reliable public sources were limited or unavailable for this query. Missing facts are not fabricated.
        </div>
      )}

      <div className="grid gap-6 md:grid-cols-2">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
          <h3 className="text-sm font-semibold uppercase tracking-wider text-blue-300">Company overview and interview process</h3>
          <p className="mt-3 text-sm leading-relaxed text-slate-300">{company.business_model || "Business model not publicly verified."}</p>
          <p className="mt-4 text-sm leading-relaxed text-slate-400">{company.interview_process || "Interview process details not publicly verified."}</p>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
          <h3 className="text-sm font-semibold uppercase tracking-wider text-violet-300">Products, Services, Roles & Skills</h3>
          <div className="mt-2 text-xs text-slate-400">
            Products & Services: {(company.products_services || []).join(", ") || "Not verified"}
          </div>
          <div className="mt-2 text-xs text-slate-400">
            Job Roles: {(company.job_roles || []).join(", ") || "Not verified"}
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {(company.required_skills || []).map((s, i) => (
              <span key={i} className="rounded-lg border border-slate-700 bg-slate-800/70 px-2.5 py-1 text-xs text-slate-200">{s}</span>
            ))}
          </div>
          <div className="mt-4 text-xs text-blue-300">
            Preparation Topics: {(company.prep_topics || []).join(", ") || "None listed"}
          </div>
        </div>
      </div>

      {!!(company.similar_companies || []).length && (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
          <h3 className="text-sm font-semibold text-white">Similarly Named Companies (Disambiguation)</h3>
          <div className="mt-3 flex flex-wrap gap-2">
            {company.similar_companies.map((c, i) => (
              <span key={i} className="rounded-lg border border-slate-800 bg-slate-950 px-3 py-1.5 text-xs text-slate-300">
                {c.name} — {c.locationOrSector}
              </span>
            ))}
          </div>
        </div>
      )}

      <div className="grid gap-6 md:grid-cols-2">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
          <h3 className="text-sm font-semibold text-white">Reported Questions (Source-Grounded Only)</h3>
          <ul className="mt-3 space-y-3 text-sm text-slate-300">
            {(company.reported_questions || []).length ? (
              company.reported_questions.map((q, i) => (
                <li key={i} className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
                  <div>{q.question}</div>
                  {q.role && <div className="mt-1 text-xs text-slate-400">Role: {q.role}</div>}
                  {q.sourceUrl && (
                    <a href={q.sourceUrl} target="_blank" rel="noreferrer" className="mt-1 inline-block text-xs text-blue-400 hover:underline">
                      Source: {q.sourceTitle || q.sourceUrl}
                    </a>
                  )}
                </li>
              ))
            ) : (
              <li className="text-slate-400">No verified external interview questions returned.</li>
            )}
          </ul>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
          <h3 className="text-sm font-semibold text-white">
            Preparation Roadmap <span className="ml-2 rounded bg-violet-500/20 px-2 py-0.5 text-[11px] text-violet-300">AI-Generated Practice</span>
          </h3>
          <div className="mt-3 space-y-3">
            {(company.roadmap || []).map((step, i) => (
              <div key={i} className="rounded-xl border border-slate-800 bg-slate-950/70 p-3 text-sm">
                <div className="font-medium text-white">{step.phase} ({step.durationWeeks || 1}w)</div>
                <div className="text-slate-400">{step.focus}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
        <h3 className="text-sm font-semibold text-white">Citations & Source Links</h3>
        <div className="mt-2 flex flex-wrap gap-3">
          {(company.citations || []).length ? (
            company.citations.map((c, i) => (
              <a key={i} href={c.uri} target="_blank" rel="noreferrer" className="text-xs text-blue-400 hover:underline">
                [{i + 1}] {c.title}
              </a>
            ))
          ) : (
            <span className="text-xs text-slate-400">No external citations attached.</span>
          )}
        </div>
      </div>
    </div>
  );
}
