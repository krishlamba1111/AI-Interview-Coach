import React, { useState } from "react";
import { Sparkles, LogOut, Menu } from "lucide-react";

const TABS = [
  ["landing", "Home"],
  ["company", "Company Profile"],
  ["config", "Configure"],
  ["interview", "AI Interviewer"],
  ["dashboard", "Dashboard"],
  ["report", "Report"],
  ["dsa", "DSA Practice"],
  ["hr", "HR Bank"],
];

export default function Navbar({ activeTab, setActiveTab, companyName, user, onLogout }) {
  const [menuOpen, setMenuOpen] = useState(false);
  function selectTab(id) {
    setMenuOpen(false);
    setActiveTab(id);
  }
  return (
    <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-[#070B14]/85 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <button onClick={() => selectTab("landing")} className="flex items-center gap-2.5 text-left">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-violet-600">
            <Sparkles className="h-5 w-5 text-white" />
          </div>
          <div>
            <div className="text-sm font-semibold tracking-tight text-white">AI Interview Coach</div>
            <div className="text-[11px] text-slate-400">Target: {companyName || "Any Company"}</div>
          </div>
        </button>

        <nav className="hidden items-center gap-1 lg:flex">
          {TABS.map(([id, label]) => (
            <button
              key={id}
              onClick={() => selectTab(id)}
              className={`rounded-lg px-2.5 py-1.5 text-xs transition ${
                activeTab === id
                  ? "bg-blue-500/15 text-blue-300 border border-blue-500/30"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              {label}
            </button>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <button type="button" aria-label="Toggle navigation" aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)} className="rounded-lg border border-slate-700 p-2 text-slate-200 lg:hidden">
            <Menu className="h-4 w-4" />
          </button>
          {user ? (
            <button
              onClick={onLogout}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-200 hover:bg-slate-800"
            >
              <LogOut className="h-3.5 w-3.5" /> Logout
            </button>
          ) : (
            <button
              onClick={() => setActiveTab("auth")}
              className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white"
            >
              Sign In
            </button>
          )}
        </div>
      </div>
      {menuOpen && (
        <nav className="grid grid-cols-2 gap-2 border-t border-slate-800 p-4 sm:grid-cols-4 lg:hidden">
          {TABS.map(([id, label]) => (
            <button key={id} onClick={() => selectTab(id)} className={`rounded-lg px-3 py-2 text-left text-sm ${activeTab === id ? "bg-blue-500/20 text-blue-300" : "text-slate-300 hover:bg-slate-800"}`}>{label}</button>
          ))}
        </nav>
      )}
    </header>
  );
}
