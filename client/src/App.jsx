import React, { lazy, Suspense, useEffect, useState } from "react";
import { Search, ArrowRight, ShieldCheck, Cpu, Code2, Video } from "lucide-react";
import Navbar from "./components/Navbar";
import CompanyProfileView from "./components/CompanyProfileView";
import InterviewConfigView from "./components/InterviewConfigView";
import InterviewerView from "./components/InterviewerView";
import DashboardView from "./components/DashboardView";
import ReportView from "./components/ReportView";
import AuthView from "./components/AuthView";
import HrBankView from "./components/HrBankView";
import { apiGet, apiPost, apiDelete, getToken, setToken } from "./api";

const DsaView = lazy(() => import("./components/DsaView"));
const PRIVATE_TABS = new Set(["config", "interview", "dashboard", "report", "dsa"]);
const PAGE_INFO = {
  company: ["Company research", "Explore sourced company information and preparation topics."],
  config: ["Configure interview", "Set your target role and practice preferences."],
  interview: ["Interview workspace", "Practice answers and review your feedback."],
  dashboard: ["Your dashboard", "Track your progress across interview sessions."],
  report: ["Performance report", "Review your assessed answers and next steps."],
  dsa: ["DSA practice", "Solve coding problems and review execution results."],
  hr: ["HR question bank", "Practice common behavioral interview questions."],
  auth: ["Your account", "Sign in to access your practice history."],
};

export default function App() {
  const [activeTab, setActiveTab] = useState("landing");
  const [user, setUser] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [suggestions, setSuggestions] = useState([]);
  const [company, setCompany] = useState(null);
  const [companyLoading, setCompanyLoading] = useState(false);
  const [companyError, setCompanyError] = useState("");
  const [companyCandidates, setCompanyCandidates] = useState([]);
  const [companyHistory, setCompanyHistory] = useState([]);
  const [historyMessage, setHistoryMessage] = useState("");
  const [startingSession, setStartingSession] = useState(false);
  const [sessionData, setSessionData] = useState(null);
  const [reportData, setReportData] = useState(null);
  const [notice, setNotice] = useState("");
  const [actionError, setActionError] = useState("");
  const [runtime, setRuntime] = useState(null);
  const liveReady = runtime?.gemini?.status === "verified";
  const [verificationMessage, setVerificationMessage] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [runtimeError, setRuntimeError] = useState("");

  const [config, setConfig] = useState({
    companyName: "Stripe",
    jobRolePreset: "Full Stack Developer",
    customRole: "",
    experienceLevel: "Fresher",
    interviewType: "Complete Mock Interview",
    difficulty: "Medium",
  });

  function checkRuntime() {
    setRuntimeError("");
    apiGet("/api/runtime").then(setRuntime)
      .catch(() => setRuntimeError("The API is unavailable. Check that the backend is running."));
  }
  useEffect(checkRuntime, []);
  useEffect(() => {
    const timer = setInterval(checkRuntime, 30000);
    return () => clearInterval(timer);
  }, []);

  async function verifyGemini() {
    if (!user) { navigate("auth"); return; }
    if (!window.confirm("Verify the configured free-tier Gemini model now? Confirm your Google project has no billing enabled first.")) return;
    setVerifying(true);
    setVerificationMessage("");
    try {
      const data = await apiPost("/api/runtime/verify-gemini", {});
      setRuntime(data);
      setVerificationMessage("Gemini verification succeeded.");
    } catch (err) {
      setVerificationMessage(err.message);
      checkRuntime();
    } finally { setVerifying(false); }
  }

  function loadCompanyHistory() {
    if (!user) { setCompanyHistory([]); return; }
    apiGet("/api/companies/history").then((data) => {
      setCompanyHistory(data.history || []);
      setHistoryMessage("");
    }).catch((err) => setHistoryMessage(err.message));
  }
  useEffect(loadCompanyHistory, [user]);

  async function openCompanyHistory(id) {
    setCompanyLoading(true);
    setCompanyError("");
    try {
      const data = await apiGet(`/api/companies/history/${id}`);
      setCompany(data.company);
      setSearchQuery(data.company.name);
      setCompanyCandidates([]);
      setConfig((c) => ({ ...c, companyName: data.company.name }));
    } catch (err) { setCompanyError(err.message); }
    finally { setCompanyLoading(false); }
  }


  async function clearCompanyHistory() {
    if (!window.confirm("Clear your saved company search history?")) return;
    try {
      await apiDelete("/api/companies/history");
      loadCompanyHistory();
    } catch (err) { setHistoryMessage(err.message); }
  }

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [activeTab]);

  useEffect(() => {
    if (!getToken()) return;
    apiGet("/api/auth/me")
      .then((d) => setUser(d.user))
      .catch(() => {
        setToken("");
        setUser(null);
      });
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      if (!searchQuery.trim()) return setSuggestions([]);
      apiGet(`/api/companies/suggestions?q=${encodeURIComponent(searchQuery)}`)
        .then((d) => setSuggestions(d.suggestions || []))
        .catch(() => setSuggestions([]));
    }, 250);
    return () => clearTimeout(t);
  }, [searchQuery]);

  function navigate(tab) {
    setActionError("");
    if (PRIVATE_TABS.has(tab) && !user) {
      setNotice("Please sign in to access your interview sessions, reports, and DSA submissions.");
      setActiveTab("auth");
      return;
    }
    setNotice("");
    if (tab === "interview" && sessionData?.session?.status === "completed") {
      setReportData({ session: sessionData.session, report: sessionData.session.report_json });
      setActiveTab("report");
      return;
    }
    setActiveTab(tab);
  }

  async function searchCompany(name, refresh = false, pageId = null) {
    const target = (name || searchQuery).trim();
    if (!target) return;
    setSuggestions([]);
    setSearchQuery(target);
    setCompanyLoading(true);
    setCompanyError("");
    setActiveTab("company");
    try {
      const res = await apiGet(`/api/companies/search?q=${encodeURIComponent(target)}&refresh=${refresh}${pageId ? `&pageId=${pageId}` : ""}`);
      setCompany(res.company);
      setCompanyCandidates(res.candidates || []);
      setConfig((c) => ({ ...c, companyName: res.company.name }));
      if (user) {
        try {
          await apiPost("/api/companies/history", { companyId: res.company.id });
          loadCompanyHistory();
        } catch (err) { setHistoryMessage(err.message); }
      }
    } catch (err) {
      setCompanyError(err.message);
    } finally {
      setCompanyLoading(false);
    }
  }

  async function startInterview(hrQuestionIndex = null) {
    if (!user) return navigate("config");
    if (!liveReady) {
      setActionError("Live Gemini is unavailable. Verify the connection before starting an interview.");
      return;
    }
    setStartingSession(true);
    setActionError("");
    try {
      const jobRole = config.jobRolePreset === "Custom" ? config.customRole || "Software Developer" : config.jobRolePreset;
      const res = await apiPost("/api/interviews/sessions", {
        companyId: company?.name?.toLowerCase() === config.companyName.trim().toLowerCase() ? company.id : null,
        companyName: config.companyName,
        jobRole,
        experienceLevel: config.experienceLevel,
        interviewType: hrQuestionIndex !== null ? "HR" : config.interviewType,
        ...(hrQuestionIndex !== null ? { hrQuestionIndex } : {}),
        difficulty: config.difficulty,
        mode: "live",
      });
      setSessionData(res);
      setActiveTab("interview");
    } catch (err) {
      setActionError(err.message || "Could not start the interview.");
    } finally {
      setStartingSession(false);
    }
  }

  async function reopenSession(sessionId) {
    try {
    const res = await apiGet(`/api/interviews/sessions/${sessionId}`);
    if (res.session.status === "completed") {
      setReportData({ session: res.session, report: res.session.report_json });
      setActiveTab("report");
      return;
    }
    if (res.session.summary?.mode !== "live") {
      setActionError("This older demo session is read-only. Start a new live interview.");
      return;
    }
    setSessionData(res);
    setActiveTab("interview");
    } catch (err) {
      setActionError(err.message || "Could not reopen the session.");
    }
  }

  async function openReport(sessionId) {
    try {
    const res = await apiGet(`/api/interviews/sessions/${sessionId}`);
    setReportData({ session: res.session, report: res.session.report_json });
    setActiveTab("report");
    } catch (err) {
      setActionError(err.message || "Could not load the report.");
    }
  }

  function handleLogout() {
    setToken("");
    setUser(null);
    setSessionData(null);
    setReportData(null);
    setActiveTab("landing");
  }

  return (
    <div className="min-h-screen text-slate-100">
      <Navbar
        activeTab={activeTab}
        setActiveTab={navigate}
        companyName={config.companyName}
        user={user}
        onLogout={handleLogout}
      />

      <main className="mx-auto max-w-7xl px-6 py-10">
        {runtimeError && <div role="alert" className="mb-6 flex flex-wrap items-center gap-3 rounded-xl border border-rose-500/30 bg-rose-950/40 p-4 text-sm text-rose-200">
          <span>{runtimeError}</span><button onClick={checkRuntime} className="rounded-lg border border-rose-400/50 px-3 py-1">Retry connection</button>
        </div>}
        <section aria-label="AI connection status" className="mb-6 space-y-2 rounded-xl border border-slate-700 bg-slate-900/70 p-4 text-sm">
          <div className="flex flex-wrap items-center gap-3">
            <p role="status" className="text-slate-300">{liveReady ? "Live AI enabled · Gemini evaluates interview answers." : "Live AI unavailable · Verify the Gemini connection to start an interview."}</p>
            {!liveReady && <button onClick={verifyGemini} disabled={verifying || !runtime}
              className="rounded-lg bg-slate-800 px-3 py-2 disabled:opacity-50">{verifying ? "Verifying…" : "Verify free Gemini"}</button>}
          </div>
          <p className="text-xs text-slate-400">Gemini · {runtime?.gemini?.status === "verified" ? `Verified · ${runtime.gemini.model}` : runtime?.gemini?.reason || "Checking configuration…"}</p>
          <p className="text-xs text-slate-400">Code execution · {runtime?.execution?.reason || "Availability unknown."}</p>
          {verificationMessage && <p role="status" className="text-amber-200">{verificationMessage}</p>}
        </section>
        {PAGE_INFO[activeTab] && (
          <div className="page-heading">
            <div className="mb-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-indigo-300">AI Interview Coach</div>
            <h1>{PAGE_INFO[activeTab][0]}</h1>
            <p>{PAGE_INFO[activeTab][1]}</p>
          </div>
        )}
        {actionError && <div role="alert" className="mb-6 rounded-xl border border-rose-500/30 bg-rose-950/30 p-4 text-rose-200">{actionError}</div>}
        {notice && (
          <div className="mb-6 rounded-xl border border-blue-500/30 bg-blue-950/30 px-4 py-3 text-xs text-blue-200">
            {notice}
          </div>
        )}

        {activeTab === "landing" && (
          <div className="space-y-16">
            <section className="landing-hero mx-auto max-w-3xl text-center">
              <div className="inline-flex items-center gap-2 rounded-full border border-blue-500/30 bg-blue-500/10 px-3.5 py-1 text-xs text-blue-300">
                Company research • Adaptive AI • DSA practice
              </div>
              <h1 className="mt-5 text-4xl font-bold tracking-tight text-white sm:text-6xl">
                Prepare Smarter. Interview Better.
              </h1>
              <p className="mt-4 text-base text-slate-400">
                Search for companies, inspect sourced profiles, practice coding, and rehearse interview answers.
              </p>

              <div className="relative mx-auto mt-8 max-w-xl">
                <form
                  onSubmit={(e) => { e.preventDefault(); searchCompany(searchQuery); }}
                  className="flex items-center gap-2 rounded-2xl border border-slate-700 bg-slate-900/90 p-2 shadow-2xl"
                >
                  <Search className="ml-3 h-5 w-5 text-slate-400" />
                  <input
                    aria-label="Company search"
                    required
                    maxLength={150}
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search any company (Google, TCS, Stripe, startups...)"
                    className="min-w-0 flex-1 bg-transparent px-2 py-2.5 text-sm text-white focus:outline-none"
                  />
                  <button type="submit" className="shrink-0 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 px-5 py-2.5 text-sm font-medium text-white">
                    Research
                  </button>
                </form>

                {!!suggestions.length && (
                  <div className="absolute left-0 right-0 z-20 mt-2 rounded-xl border border-slate-800 bg-slate-950 p-2 text-left">
                    {suggestions.map((s) => (
                      <button
                        key={s.id || s.name}
                        onClick={() => { setSearchQuery(s.name); searchCompany(s.name); }}
                        className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm text-slate-200 hover:bg-slate-900"
                      >
                        <span>{s.name}</span>
                        <span className="text-xs text-slate-500">{s.industry || "Cached"}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="mt-6 flex justify-center gap-3">
                <button
                  onClick={() => navigate("config")}
                  className="inline-flex items-center gap-2 rounded-xl bg-white px-6 py-3 text-sm font-semibold text-slate-950 hover:bg-slate-200"
                >
                  Start Interview <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </section>

            <section className="grid gap-5 md:grid-cols-4">
              {[
                [ShieldCheck, "Company Search", "Public sources with citations and cached profiles."],
                [Cpu, "Adaptive AI", "Gemini generates follow-ups and evaluates answers when connected."],
                [Code2, "DSA Practice", "Practice with the code editor and review your solutions."],
                [Video, "Camera & voice", "Optional camera preview and browser speech controls."],
              ].map(([Icon, title, desc]) => (
                <div key={title} className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
                  <Icon className="h-5 w-5 text-blue-400" />
                  <h3 className="mt-3 font-semibold text-white">{title}</h3>
                  <p className="mt-1.5 text-sm text-slate-400">{desc}</p>
                </div>
              ))}
            </section>
          </div>
        )}

        {activeTab === "auth" && (
          <AuthView
            onAuthenticated={(u) => {
              setUser(u);
              setNotice("");
              setActiveTab("dashboard");
            }}
          />
        )}

            {activeTab === "company" && (
          <div className="space-y-6">
            <form onSubmit={(e) => { e.preventDefault(); searchCompany(searchQuery); }}
              className="flex flex-wrap gap-3 rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
              <label htmlFor="company-search" className="w-full text-sm font-medium text-slate-300">Company search</label>
              <input id="company-search" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Enter a company name" maxLength={150} required
                className="min-w-0 flex-1 rounded-xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-sm text-white" />
              <button disabled={companyLoading} className="rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 px-5 py-2.5 text-sm font-medium text-white disabled:opacity-50">
                {companyLoading ? "Searching…" : "Search"}
              </button>
            </form>
            <p className="text-sm text-slate-400">Search uses public Wikipedia summaries. Results may include similarly named organizations.</p>
            {!!companyCandidates.length && <div className="flex flex-wrap gap-2">
              {companyCandidates.map((item) => <button key={item.pageId}
                onClick={() => searchCompany(searchQuery, false, item.pageId)}
                className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm">{item.name}</button>)}
            </div>}
            {user && <section className="rounded-2xl border border-slate-800 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-semibold">Recent company searches</h2>
                {!!companyHistory.length && <button onClick={clearCompanyHistory} className="text-sm text-rose-300">Clear history</button>}
              </div>
              {historyMessage && <p role="alert" className="text-sm text-amber-300">{historyMessage}</p>}
              <div className="mt-3 flex flex-wrap gap-2">
                {companyHistory.map((item) => <button key={item.id} onClick={() => openCompanyHistory(item.id)}
                  className="rounded-lg bg-slate-800 px-3 py-2 text-sm">{item.name}</button>)}
                {!companyHistory.length && <p className="text-sm text-slate-400">No saved searches yet.</p>}
              </div>
            </section>}
            <CompanyProfileView company={company} loading={companyLoading} error={companyError}
              allowSummary={Boolean(user && liveReady)}
              onRefresh={() => searchCompany(company?.name, true)} onConfigure={() => navigate("config")} />
          </div>
        )}

        {activeTab === "config" && (
          <InterviewConfigView
            liveReady={liveReady}
            config={config}
            setConfig={setConfig}
            starting={startingSession}
            onStart={() => startInterview()}
          />
        )}

        {activeTab === "interview" && (
          <InterviewerView
            onConfigure={() => navigate("config")}
            sessionData={sessionData}
            setSessionData={setSessionData}
            onCompletedReport={(res) => {
              setReportData({ session: res.session, report: res.report });
              setActiveTab("report");
            }}
          />
        )}

        {activeTab === "dashboard" && (
          <DashboardView onOpenSession={reopenSession} onOpenReport={openReport} />
        )}

        {activeTab === "report" && (
          <ReportView reportData={reportData} onBackDashboard={() => setActiveTab("dashboard")} />
        )}

        {activeTab === "dsa" && <Suspense fallback={<p>Loading DSA practice…</p>}><DsaView liveReady={liveReady} executionAvailable={runtime?.execution?.status === "configured-unverified"} company={company} companyHistory={companyHistory} /></Suspense>}

        {activeTab === "hr" && (
          <HrBankView onPractice={(index) => (user ? startInterview(index) : navigate("config"))} />
        )}
      </main>

      <footer className="border-t border-slate-800/80 py-6 text-center text-xs text-slate-500">
        AI Interview Coach • Grounded company profiles & AI-generated practice drills are labeled separately.
      </footer>
    </div>
  );
}
