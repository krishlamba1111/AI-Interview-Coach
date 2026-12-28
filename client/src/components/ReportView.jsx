import React from "react";

export default function ReportView({ reportData, onBackDashboard }) {
  if (!reportData?.report) {
    return <div className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900/60 p-8 text-slate-300">
      <p>Select a completed interview from your dashboard to view its report.</p>
      <button onClick={onBackDashboard} className="rounded-xl bg-blue-600 px-4 py-2 text-sm text-white">Open Dashboard</button>
    </div>;
  }

  const { session, report } = reportData;
  const assessed = report.assessedCategories || {};

  return (
    <div className="space-y-6">
      {report.mode === "local-demo" && (
        <p role="status" className="rounded-xl border border-amber-500/30 bg-amber-950/40 p-4 text-sm text-amber-200">
          Local demo report · Scores reflect answer length only. This report does not assess interview quality.
        </p>
      )}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-800 bg-slate-900/70 p-6">
        <div>
          <h2 className="text-2xl font-bold text-white">Final Interview Report — {session?.company_name}</h2>
          <p className="text-sm text-slate-400">{session?.job_role} • {session?.interview_type}</p>
        </div>
        <button onClick={onBackDashboard} className="rounded-xl border border-slate-700 px-4 py-2 text-xs text-slate-200">
          Back to Dashboard
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
          <div className="text-xs text-slate-400">Overall Score</div>
          <div className="mt-1 text-3xl font-bold text-white">{report.overallScore ?? "N/A"}</div>
        </div>
        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
          <div className="text-xs text-slate-400">HR Score</div>
          <div className="mt-1 text-3xl font-bold text-blue-300">{assessed.hr ? (report.hrScore ?? "N/A") : "Not Assessed"}</div>
        </div>
        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
          <div className="text-xs text-slate-400">Technical Score</div>
          <div className="mt-1 text-3xl font-bold text-violet-300">{assessed.technical ? (report.technicalScore ?? "N/A") : "Not Assessed"}</div>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
        <h3 className="text-sm font-semibold text-white">Answer Quality</h3>
        <p className="mt-2 text-sm text-slate-300">{report.answerQuality}</p>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
          <h3 className="text-sm font-semibold text-emerald-300">Strengths</h3>
          <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-slate-300">
            {(report.strengths?.length ? report.strengths : ["No strengths recorded."]).map((s, i) => <li key={i}>{s}</li>)}
          </ul>
        </div>
        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
          <h3 className="text-sm font-semibold text-amber-300">Weaknesses</h3>
          <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-slate-300">
            {(report.weaknesses || []).map((w, i) => <li key={i}>{w}</li>)}
          </ul>
        </div>
        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
          <h3 className="text-sm font-semibold text-blue-300">Recommendations</h3>
          <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-slate-300">
            {(report.recommendations || []).map((r, i) => <li key={i}>{r}</li>)}
          </ul>
        </div>
      </div>
    </div>
  );
}
