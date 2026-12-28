import React, { useEffect, useState } from "react";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip } from "recharts";
import { apiGet } from "../api";

export default function DashboardView({ onOpenSession, onOpenReport }) {
  const [sessions, setSessions] = useState([]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    apiGet("/api/interviews/sessions")
      .then((d) => { setSessions(d.sessions || []); setSummary(d.summary); })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-8 text-slate-300">Loading your interview history...</div>;
  if (error) return <div className="rounded-2xl border border-rose-500/30 bg-rose-950/30 p-6 text-rose-200">{error}</div>;

  const chartData = sessions
    .slice()
    .reverse()
    .map((s, idx) => ({
      label: `#${idx + 1} ${s.company_name}`,
      score: s.overall_score !== null ? Number(s.overall_score) : null,
    })).filter((s) => s.score !== null);
  const latestReport = sessions.find((s) => s.status === "completed" && s.report_json)?.report_json;

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
          <p className="text-sm text-slate-400">Total interviews</p>
          <p className="mt-2 text-3xl font-bold text-white">{summary?.total ?? "—"}</p>
        </div>
        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
          <p className="text-sm text-slate-400">Average score · includes demo sessions</p>
          <p className="mt-2 text-3xl font-bold text-indigo-300">{summary?.average == null ? "Not assessed" : `${Number(summary.average).toFixed(1)}/10`}</p>
        </div>
      </div>
      {latestReport && (
        <div className="grid gap-4 md:grid-cols-2">
          {[["Recent strengths", latestReport.strengths], ["Areas to improve", latestReport.weaknesses]].map(([title, items]) => (
            <section key={title} className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
              <h3 className="font-semibold text-white">{title}</h3>
              <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-slate-300">
                {(items?.length ? items : ["No feedback available yet."]).map((item, i) => <li key={i}>{item}</li>)}
              </ul>
            </section>
          ))}
        </div>
      )}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6">
        <h2 className="text-2xl font-bold text-white">Interview Dashboard</h2>
        <p className="mt-1 text-sm text-slate-400">Track sessions, reopen transcripts, and inspect completed reports.</p>
        {chartData.length ? <div className="mt-5 h-56 min-w-0">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData}>
              <XAxis dataKey="label" stroke="#94a3b8" fontSize={11} />
              <YAxis domain={[0, 10]} stroke="#94a3b8" fontSize={12} />
              <Tooltip contentStyle={{ backgroundColor: "#111c30", borderColor: "#334155", borderRadius: 12 }} />
              <Bar dataKey="score" fill="#3b82f6" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div> : <p className="mt-5 text-sm text-slate-400">Score trends will appear after an assessed session.</p>}
      </div>

      <div className="space-y-3">
        {!sessions.length && (
          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 text-sm text-slate-400">No interview sessions yet.</div>
        )}
        {sessions.map((s) => (
          <div key={s.id} className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
            <div>
              <div className="font-semibold text-white">{s.company_name} — {s.job_role} {s.is_demo && <span className="text-xs text-amber-300">· Demo</span>}</div>
              <div className="text-xs text-slate-400">
                {s.interview_type} • {s.experience_level} • {s.status} • Score: {s.overall_score ?? "Unassessed"}
              </div>
            </div>
            <div className="flex gap-2">
              <button onClick={() => onOpenSession(s.id)} className="rounded-xl border border-slate-700 px-3.5 py-2 text-xs text-slate-200 hover:bg-slate-800">
                Reopen Session
              </button>
              {s.status === "completed" && (
                <button onClick={() => onOpenReport(s.id)} className="rounded-xl bg-violet-600/20 border border-violet-500/40 px-3.5 py-2 text-xs text-violet-200">
                  View Report
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
