import React, { useState } from "react";
import { apiPost, setToken } from "../api";

export default function AuthView({ onAuthenticated }) {
  const [mode, setMode] = useState("login");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const endpoint = mode === "register" ? "/api/auth/register" : "/api/auth/login";
      const payload = mode === "register" ? { fullName, email, password } : { email, password };
      const res = await apiPost(endpoint, payload);
      setToken(res.token);
      onAuthenticated(res.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-md rounded-2xl border border-slate-800 bg-slate-900/80 p-8">
      <div className="flex gap-2 rounded-xl bg-slate-950 p-1">
        <button
          type="button"
          onClick={() => { setMode("login"); setError(""); }}
          className={`flex-1 rounded-lg py-2 text-xs font-medium ${mode === "login" ? "bg-blue-600 text-white" : "text-slate-400"}`}
        >
          Login
        </button>
        <button
          type="button"
          onClick={() => { setMode("register"); setError(""); }}
          className={`flex-1 rounded-lg py-2 text-xs font-medium ${mode === "register" ? "bg-blue-600 text-white" : "text-slate-400"}`}
        >
          Register
        </button>
      </div>

      <h2 className="mt-6 text-2xl font-bold text-white">
        {mode === "register" ? "Create your account" : "Sign in to continue"}
      </h2>
      <p className="mt-1 text-xs text-slate-400">
        Interview history, final reports, and DSA submissions are isolated per user.
      </p>

      {error && <div className="mt-4 rounded-xl border border-rose-500/40 bg-rose-950/40 p-3 text-xs text-rose-200">{error}</div>}

      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        {mode === "register" && (
          <div>
            <label htmlFor="auth-name" className="block text-xs text-slate-400">Full Name</label>
            <input
              id="auth-name"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white"
            />
          </div>
        )}
        <div>
          <label htmlFor="auth-email" className="block text-xs text-slate-400">Email</label>
          <input
            id="auth-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white"
          />
        </div>
        <div>
          <label htmlFor="auth-password" className="block text-xs text-slate-400">Password (min 8 chars)</label>
          <input
            id="auth-password"
            type="password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white"
          />
        </div>
        <button
          disabled={loading}
          className="w-full rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
        >
          {loading ? "Please wait..." : mode === "register" ? "Create Account" : "Login"}
        </button>
      </form>
    </div>
  );
}
