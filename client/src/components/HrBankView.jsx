import React, { useEffect, useState } from "react";
import { apiGet } from "../api";

export default function HrBankView({ onPractice }) {
  const [questions, setQuestions] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let active = true;
    apiGet("/api/interviews/hr-bank")
      .then((data) => { if (active) setQuestions(data.questions || []); })
      .catch((err) => { if (active) setError(err.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);
  if (loading) return <p>Loading HR questions…</p>;
  if (error) return <p role="alert">{error}</p>;
  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
      {questions.map((item, index) => (
        <div key={item.q} className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-900/70 p-6">
          <div>
            <h3 className="text-lg font-semibold text-white">{item.q}</h3>
            <p className="mt-2 text-sm text-slate-400">{item.tip}</p>
          </div>
          <button onClick={() => onPractice(index)} className="mt-5 w-fit rounded-xl border border-blue-500/40 bg-blue-500/10 px-4 py-2 text-xs font-medium text-blue-300 hover:bg-blue-500/20">
            Practice in Interviewer
          </button>
        </div>
      ))}
    </div>
  );
}
