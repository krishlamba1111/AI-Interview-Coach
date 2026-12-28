import React from "react";

const ROLES = [
  "Frontend Developer",
  "Backend Developer",
  "Full Stack Developer",
  "Software Developer",
  "Data Analyst",
  "Custom",
];

export default function InterviewConfigView({ config, setConfig, onStart, starting, liveReady }) {
  return (
    <div className="mx-auto max-w-2xl rounded-2xl border border-slate-800 bg-slate-900/70 p-8">
      <h2 className="text-2xl font-bold text-white">Configure Mock Interview</h2>
      <p className="mt-1 text-sm text-slate-400">{liveReady ? "Gemini evaluates answers and generates adaptive follow-ups." : "Verify the Gemini connection before starting an interview."}</p>

      <div className="mt-6 space-y-5">
        <div>
          <label htmlFor="config-company" className="block text-xs font-medium text-slate-400">Company</label>
          <input
            id="config-company"
            maxLength={150}
            value={config.companyName}
            onChange={(e) => setConfig({ ...config, companyName: e.target.value })}
            className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-sm text-white"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="config-role" className="block text-xs font-medium text-slate-400">Job Role</label>
            <select
              id="config-role"
              value={config.jobRolePreset}
              onChange={(e) => setConfig({ ...config, jobRolePreset: e.target.value })}
              className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white"
            >
              {ROLES.map((r) => <option key={r}>{r}</option>)}
            </select>
          </div>

          <div>
            <label htmlFor="config-experience" className="block text-xs font-medium text-slate-400">Experience</label>
            <select
              id="config-experience"
              value={config.experienceLevel}
              onChange={(e) => setConfig({ ...config, experienceLevel: e.target.value })}
              className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white"
            >
              <option>Fresher</option>
              <option>Experienced</option>
            </select>
          </div>
        </div>

        {config.jobRolePreset === "Custom" && (
          <div>
            <label htmlFor="config-custom-role" className="block text-xs font-medium text-slate-400">Custom Role</label>
            <input
              id="config-custom-role"
              maxLength={120}
              value={config.customRole}
              onChange={(e) => setConfig({ ...config, customRole: e.target.value })}
              placeholder="e.g., Site Reliability Engineer"
              className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-sm text-white"
            />
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="config-type" className="block text-xs font-medium text-slate-400">Interview Type</label>
            <select
              id="config-type"
              value={config.interviewType}
              onChange={(e) => setConfig({ ...config, interviewType: e.target.value })}
              className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white"
            >
              <option>HR</option>
              <option>Technical</option>
              <option>DSA</option>
              <option>Complete Mock Interview</option>
            </select>
          </div>

          <div>
            <label htmlFor="config-difficulty" className="block text-xs font-medium text-slate-400">Difficulty</label>
            <select
              id="config-difficulty"
              value={config.difficulty}
              onChange={(e) => setConfig({ ...config, difficulty: e.target.value })}
              className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white"
            >
              <option>Easy</option>
              <option>Medium</option>
              <option>Hard</option>
            </select>
          </div>
        </div>

        <button
          disabled={!liveReady || starting || !config.companyName.trim() || (config.jobRolePreset === "Custom" && !config.customRole.trim())}
          onClick={onStart}
          className="w-full rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 py-3 text-sm font-semibold text-white hover:opacity-95 disabled:opacity-50"
        >
          {starting ? "Starting Session..." : "Launch AI Interviewer"}
        </button>
      </div>
    </div>
  );
}
