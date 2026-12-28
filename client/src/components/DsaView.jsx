import React, { useEffect, useMemo, useRef, useState } from "react";
import Editor from "@monaco-editor/react";
import "../monacoSetup";
import { Play, Lightbulb } from "lucide-react";
import { apiGet, apiPost } from "../api";
import { recommendationScore } from "../hooks/practiceRecommendations";

export default function DsaView({ liveReady = false, executionAvailable = false, company = null, companyHistory = [] }) {
  const [topics, setTopics] = useState([]);
  const [selectedTopic, setSelectedTopic] = useState("All");
  const [problems, setProblems] = useState([]);
  const [activeProblem, setActiveProblem] = useState(null);
  const [language, setLanguage] = useState("python");
  const [code, setCode] = useState("");
  const [showHints, setShowHints] = useState(false);
  const [result, setResult] = useState(null);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState("");
  const [history, setHistory] = useState([]);
  const [historyError, setHistoryError] = useState("");
  const drafts = useRef({});
  const [query, setQuery] = useState("");
  const [difficulty, setDifficulty] = useState("All");
  const [status, setStatus] = useState("All");
  const [progress, setProgress] = useState([]);
  const [companyProgress, setCompanyProgress] = useState([]);
  const [stats, setStats] = useState(null);
  const [companyId, setCompanyId] = useState("");
  const [selectedCompany, setSelectedCompany] = useState(null);
  const [loading, setLoading] = useState(true);
  const [progressMessage, setProgressMessage] = useState("");
  const [page, setPage] = useState(0);
  const [review, setReview] = useState("");
  const [jobDescription, setJobDescription] = useState("");
  const languages = [["python","Python"],["javascript","JavaScript"],["cpp","C++"],["java","Java"],["c","C"]];

  function loadProgress() {
    apiGet("/api/dsa/progress").then(d => {
      setProgress(d.progress || []);
      setCompanyProgress(d.companyProgress || []);
      setStats(d.stats || null);
    })
      .catch(err => setProgressMessage(err.message));
  }
  useEffect(loadProgress, []);

  useEffect(() => {
    let live = true;
    setSelectedCompany(null);
    if (!companyId) return () => { live = false; };
    const cached = company?.id === companyId ? Promise.resolve({ company }) :
      apiGet(`/api/companies/history/${companyId}`);
    cached.then(d => { if (live) setSelectedCompany(d.company); })
      .catch(err => { if (live) setProgressMessage(err.message); });
    return () => { live = false; };
  }, [companyId, company]);

  const solvedSlugs = useMemo(() => new Set([
    ...progress.filter(p => p.self_reported_solved).map(p => p.problem_slug),
    ...history.filter(h => h.verdict === "Accepted").map(h => h.problem_slug),
  ]), [progress, history]);
  const filtered = useMemo(() => {
    const topicsFromSource = selectedCompany?.data_status === "grounded" ?
      (selectedCompany.prep_topics || []).map(t => String(t).toLowerCase()) : [];
    const evidence = [...topicsFromSource, companyId ? jobDescription : ""].join(" ");
    const rank = p => recommendationScore(p, evidence);
    return problems.filter(p => (selectedTopic === "All" || p.topic === selectedTopic) &&
      (!query || `${p.title} ${p.topic}`.toLowerCase().includes(query.toLowerCase())) &&
      (difficulty === "All" || p.difficulty === difficulty) &&
      (status === "All" || (status === "Solved" ? solvedSlugs.has(p.slug) : !solvedSlugs.has(p.slug))))
      .sort((a,b) => rank(b)-rank(a));
  }, [problems, selectedTopic, query, difficulty, status, solvedSlugs, selectedCompany, companyId, jobDescription]);
  useEffect(() => { setPage(0); }, [query, difficulty, status, selectedTopic, companyId]);
  useEffect(() => {
    if (!filtered.some(p => p.slug === activeProblem?.slug)) {
      setActiveProblem(filtered[0] || null);
      setResult(null);
      setReview("");
      setShowHints(false);
    }
  }, [filtered, activeProblem]);

  function reviewDraft() {
    if (!code.trim()) return setReview("Add code before requesting a local review.");
    const lines = code.split("\n").filter(line => line.trim()).length;
    setReview(`Local checklist · ${lines} non-empty lines. Check input parsing, boundary cases and the target complexity. This review does not execute or validate your code.`);
  }
  async function reviewWithGemini() {
    if (!activeProblem || !liveReady) return;
    setReview("Requesting Gemini review…");
    try {
      const data = await apiPost("/api/dsa/review", { slug: activeProblem.slug, language, sourceCode: code });
      setReview(`${data.summary} · Time: ${data.timeComplexity} · Space: ${data.spaceComplexity}`);
    } catch (err) { setReview(err.message); }
  }

  async function savePractice(solved) {
    if (!activeProblem) return;
    try {
      await apiPost("/api/dsa/progress", { slug: activeProblem.slug, language, solved, companyId: companyId || null });
      setProgressMessage(solved ? "Saved as self-reported solved." : "Practice attempt saved.");
      loadProgress();
    } catch (err) { setProgressMessage(err.message); }
  }

  function loadHistory() {
    apiGet("/api/dsa/submissions")
      .then((data) => { setHistory(data.submissions || []); setHistoryError(""); })
      .catch((err) => setHistoryError(err.message));
  }

  useEffect(() => { loadHistory(); }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    apiGet("/api/dsa/problems").then((d) => {
      if (!active) return;
      setTopics(d.topics || []);
      setProblems(d.problems || []);
    }).catch((err) => { if (active) setError(err.message); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (activeProblem) {
      const key = `${activeProblem.slug}:${language}`;
      setCode(drafts.current[key] ?? activeProblem.starterCode[language] ?? "");
    }
  }, [language, activeProblem]);

  async function handleSubmit() {
    if (!activeProblem) return;
    setRunning(true);
    setError("");
    try {
      const res = await apiPost("/api/dsa/submit", {
        slug: activeProblem.slug,
        language,
        sourceCode: code,
      });
      setResult(res);
      loadHistory();
    } catch (err) {
      setError(err.message);
    } finally {
      setRunning(false);
    }
  }

  return (
    <div className="min-w-0 space-y-4">
      {error && <p role="alert" className="rounded-xl border border-rose-500/30 bg-rose-950/30 p-4 text-sm text-rose-200">{error}</p>}
      {!executionAvailable && <p className="text-sm text-amber-300">Code execution unavailable. Problems, hints and progress remain available.</p>}
      <section className="grid gap-3 rounded-2xl border border-slate-800 bg-slate-900/70 p-4 sm:grid-cols-2 lg:grid-cols-4">
        <input aria-label="Search questions" placeholder="Search title or topic" value={query} onChange={e => setQuery(e.target.value)}
          className="min-w-0 rounded-lg border border-slate-700 bg-slate-950 p-2 text-sm" />
        <select aria-label="Difficulty" value={difficulty} onChange={e => setDifficulty(e.target.value)} className="rounded-lg bg-slate-950 p-2 text-sm">
          {["All","Easy","Medium","Hard"].map(x => <option key={x}>{x}</option>)}
        </select>
        <select aria-label="Completion filter" value={status} onChange={e => setStatus(e.target.value)} className="rounded-lg bg-slate-950 p-2 text-sm">
          {["All","Solved","Unsolved"].map(x => <option key={x}>{x}</option>)}
        </select>
        <select aria-label="Preparation company" value={companyId} onChange={e => { setCompanyId(e.target.value); setJobDescription(""); }} className="min-w-0 rounded-lg bg-slate-950 p-2 text-sm">
          <option value="">Balanced practice</option>
          {[...new Map([...(company?.id ? [company] : []), ...companyHistory].map(c => [c.id,c])).values()]
            .map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <p className="text-xs text-slate-400 sm:col-span-2 lg:col-span-4">
          {companyId ? "Recommendations prioritize explicitly mentioned algorithms in preparation topics or the job description below. This does not establish company interview history." :
            "Balanced original practice variants. Company interview questions are not asserted."}
          {" "}{solvedSlugs.size} solved · {progress.length} tracked · {filtered.length} matching
        </p>
        {progressMessage && <p role="status" className="text-sm text-blue-300 sm:col-span-2">{progressMessage}</p>}
      </section>
      {companyId && <label className="block space-y-2 text-sm text-slate-300">
        <span>Optional job description for practice recommendations</span>
        <textarea value={jobDescription} maxLength={10000} onChange={e => setJobDescription(e.target.value)}
          placeholder="Paste relevant algorithm requirements here"
          className="block w-full rounded-xl border border-slate-700 bg-slate-950 p-3" />
      </label>}
      {stats && <details className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 text-sm">
        <summary className="cursor-pointer font-semibold">Practice progress · {stats.solved} solved</summary>
        <p className="mt-2 text-slate-400">Includes self-reported solves and accepted submissions.</p>
        {companyId && <p className="mt-2 text-blue-300">Company preparation · {companyProgress.filter(p => p.company_id === companyId && p.self_reported_solved).length} self-solved</p>}
        <div className="mt-3 flex flex-wrap gap-2">
          {Object.entries({ ...stats.byDifficulty, ...stats.byTopic }).map(([name, count]) =>
            <span key={name} className="rounded-lg bg-slate-950 px-3 py-2">{name} · {count.solved}/{count.total}</span>)}
        </div>
      </details>}
      <div className="flex flex-wrap gap-2">
        {["All", ...topics].map((t) => (
          <button
            key={t}
            onClick={() => setSelectedTopic(t)}
            className={`rounded-lg px-3 py-1.5 text-xs ${
              selectedTopic === t ? "bg-blue-600 text-white" : "bg-slate-900 text-slate-300 border border-slate-800"
            }`}
          >
            {t}
          </button>
        ))}
      </div>
      <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
        <h3 className="font-semibold text-white">Recent submissions</h3>
        {historyError ? <p className="mt-2 text-sm text-rose-300">{historyError}</p> :
          history.length ? <ul className="mt-3 space-y-2 text-sm text-slate-300">
            {history.map((item) => <li key={item.id}>{item.problem_slug} · {item.language} · {item.verdict}</li>)}
          </ul> : <p className="mt-2 text-sm text-slate-400">No submissions yet.</p>}
      </section>

      <div className="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="min-w-0 space-y-4 lg:col-span-5">
          <div className="flex flex-wrap gap-2">
            {filtered.slice(page * 20, (page + 1) * 20).map((p) => (
              <button
                key={p.slug}
                onClick={() => { setActiveProblem(p); setResult(null); setReview(""); setShowHints(false); }}
                className={`shrink-0 rounded-xl border px-3 py-2 text-xs ${
                  activeProblem?.slug === p.slug ? "border-violet-500 bg-violet-500/15 text-white" : "border-slate-800 bg-slate-900 text-slate-400"
                }`}
              >
                {p.title} ({p.difficulty})
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-300">
            <button disabled={page === 0} onClick={() => setPage(p => p-1)} className="rounded bg-slate-800 px-3 py-2 disabled:opacity-40">Previous</button>
            <span>Page {page+1} of {Math.max(1, Math.ceil(filtered.length/20))}</span>
            <button disabled={(page+1)*20 >= filtered.length} onClick={() => setPage(p => p+1)} className="rounded bg-slate-800 px-3 py-2 disabled:opacity-40">Next</button>
            <button disabled={!filtered.length} onClick={() => {
              const index = Math.floor(Math.random() * filtered.length);
              setActiveProblem(filtered[index]); setPage(Math.floor(index / 20));
              setResult(null); setReview(""); setShowHints(false);
            }}
              className="rounded bg-slate-800 px-3 py-2 disabled:opacity-40">Random</button>
          </div>
          {loading && <p>Loading questions…</p>}
          {!loading && !filtered.length && <p>No questions match these filters.</p>}

          {activeProblem && (
            <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
              <div className="text-xs text-blue-300">{activeProblem.topic} • {activeProblem.difficulty}</div>
              <h3 className="mt-1 text-lg font-bold text-white">{activeProblem.title}</h3>
              <p className="mt-3 text-sm leading-relaxed text-slate-300">{activeProblem.statement}</p>
              {activeProblem.inputFormat && <p className="mt-2 text-xs text-slate-400">
                {activeProblem.inputFormat} {activeProblem.outputFormat} {activeProblem.constraints}
              </p>}
              {activeProblem.timeComplexity && <p className="mt-2 text-xs text-blue-300">
                Target time {activeProblem.timeComplexity} · Space {activeProblem.spaceComplexity}
              </p>}
              <div className="mt-3 flex flex-wrap gap-2 text-xs">
                <button onClick={() => savePractice(false)} className="rounded-lg bg-slate-800 px-3 py-2">Log attempt</button>
                <button onClick={() => savePractice(true)} className="rounded-lg bg-slate-800 px-3 py-2">Mark self-solved</button>
              </div>

              <div className="mt-4 space-y-2">
                {activeProblem.samples.map((s, i) => (
                  <pre key={i} className="rounded-xl bg-slate-950 p-3 text-xs text-slate-200">
                    Input: {s.input}{"\n"}Output: {s.output}
                  </pre>
                ))}
              </div>

              <button onClick={() => setShowHints((v) => !v)} className="mt-4 inline-flex items-center gap-1.5 text-xs text-amber-300 hover:underline">
                <Lightbulb className="h-3.5 w-3.5" /> {showHints ? "Hide Hints" : "Show Hints"}
              </button>
              {showHints && (
                <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-slate-300">
                  {activeProblem.hints.map((h, i) => <li key={i}>{h}</li>)}
                </ul>
              )}
            </div>
          )}
        </div>

        <div className="min-w-0 space-y-4 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-800 bg-slate-900/70 px-4 py-3">
            <select aria-label="Programming language" value={language} onChange={(e) => { setLanguage(e.target.value); setResult(null); setReview(""); }} className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white">
              {languages.map(([value,label]) => <option key={value} value={value}>{label}</option>)}
            </select>
            <button onClick={handleSubmit} disabled={running || !executionAvailable} className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 px-4 py-2 text-xs font-semibold text-white disabled:opacity-50">
              <Play className="h-3.5 w-3.5" /> {running ? "Running..." : "Submit Solution"}
            </button>
          </div>
          <button onClick={reviewDraft} className="rounded-lg bg-slate-800 px-3 py-2 text-sm">Review draft locally</button>
          <button onClick={reviewWithGemini} disabled={!liveReady || !activeProblem} className="ml-2 rounded-lg bg-slate-800 px-3 py-2 text-sm disabled:opacity-50">Gemini code review</button>
          {review && <p role="status" className="text-sm text-slate-300">{review}</p>}

          <div className="min-w-0 overflow-hidden rounded-2xl border border-slate-800">
            <Editor width="100%" height="380px" options={{ automaticLayout: true, minimap: { enabled: false } }} language={language} theme="vs-dark" value={code} onChange={(v) => {
              const next = v || "";
              setCode(next);
              if (activeProblem) drafts.current[`${activeProblem.slug}:${language}`] = next;
            }} />
          </div>

          {result && (
            <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 text-sm">
              <div className="font-semibold text-white">Verdict: {result.verdict}</div>
              <pre className="mt-2 overflow-x-auto rounded-xl bg-slate-950 p-3 text-xs text-slate-300">
                {JSON.stringify(result.results, null, 2)}
              </pre>
              {result.aiReview?.summary && <p className="mt-3 text-xs text-blue-300">{result.aiReview.summary}</p>}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
