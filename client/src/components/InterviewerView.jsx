import React, { useState } from "react";
import { Camera, Send, CheckCircle } from "lucide-react";
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip } from "recharts";
import { apiPost } from "../api";
import { useAVTelemetry } from "../hooks/useAVTelemetry";
import { useInterviewVoice } from "../hooks/useInterviewVoice";

export default function InterviewerView({ sessionData, setSessionData, onCompletedReport, onConfigure }) {
  const [answer, setAnswer] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [completing, setCompleting] = useState(false);
  const [error, setError] = useState("");
  const [usedVoice, setUsedVoice] = useState(false);
  const { videoRef, permissionState, requestPermissions, stopCamera, postureFeedback } = useAVTelemetry();
  const currentTurn = sessionData?.turns?.at(-1);
  const voice = useInterviewVoice(currentTurn?.answer_text ? "" : currentTurn?.question, (text) => {
    setUsedVoice(true);
    setAnswer(text);
  });

  if (!sessionData?.session) {
    return <div className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900/60 p-8 text-slate-300">
      <p>Configure and launch an interview session first.</p>
      <button onClick={onConfigure} className="rounded-xl bg-blue-600 px-4 py-2 text-sm text-white">Configure Interview</button>
    </div>;
  }

  const turns = sessionData.turns || [];
  const activeTurn = turns[turns.length - 1];
  const awaitingReport = Boolean(activeTurn?.answer_text);
  const hasDemoScores = turns.some((turn) => turn.evaluation?.mode === "local-demo");
  const chartData = turns
    .filter((t) => typeof t.evaluation?.score === "number")
    .map((t) => ({ turn: `T${t.turn_index}`, score: Number(t.evaluation.score) }));

  async function handleSubmit(e) {
    e.preventDefault();
    if (!answer.trim() || !activeTurn) return;
    voice.stopListening();
    setSubmitting(true);
    setError("");
    try {
      const res = await apiPost(`/api/interviews/sessions/${sessionData.session.id}/answer`, {
        turnId: activeTurn.id,
        answerText: answer,
        answerMode: usedVoice ? "voice" : "text",
      });
      setSessionData((prev) => ({
        ...prev,
        session: { ...prev.session, current_difficulty: res.currentDifficulty, overall_score: res.overallScore },
        turns: res.turns,
      }));
      setAnswer("");
      setUsedVoice(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleComplete() {
    setCompleting(true);
    setError("");
    try {
      const res = await apiPost(`/api/interviews/sessions/${sessionData.session.id}/complete`, {});
      setSessionData((prev) => ({ ...prev, session: res.session, turns: res.turns }));
      onCompletedReport(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setCompleting(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <div className="space-y-6 lg:col-span-2">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6">
          {error && <p role="alert" className="mb-4 text-sm text-rose-300">{error}</p>}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
            <span>{sessionData.session.company_name} • {sessionData.session.job_role}</span>
            <div className="flex items-center gap-2">
              <span className="rounded-full bg-violet-500/20 px-3 py-1 text-violet-300">
                Difficulty: {sessionData.session.current_difficulty}
              </span>
              <button
                type="button"
                disabled={completing || !turns.some((turn) => turn.answer_text)}
                onClick={handleComplete}
                className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-3 py-1 text-emerald-300 hover:bg-emerald-500/30 disabled:opacity-50"
              >
                <CheckCircle className="h-3.5 w-3.5" /> {completing ? "Finishing..." : "Finish & Report"}
              </button>
            </div>
          </div>
          <h3 className="mt-4 text-xl font-semibold text-white">
            {awaitingReport ? "Practice complete. Select Finish & Report to review your results." : activeTurn?.question}
          </h3>

          {!awaitingReport && <form onSubmit={handleSubmit} className="mt-5 space-y-3">
            <textarea
              rows={5}
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              aria-label="Interview answer"
              placeholder="Type your response or enable microphone for live speech-to-text..."
              className="w-full rounded-xl border border-slate-700 bg-slate-950 p-4 text-sm text-white focus:border-blue-500 focus:outline-none"
            />
            <div className="space-y-3 rounded-xl border border-slate-700 p-3 text-sm text-slate-300">
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={voice.readAloud} onChange={(e) => voice.setReadAloud(e.target.checked)} />
                Read questions aloud
              </label>
              {voice.supported && !voice.localAvailable && <label className="flex items-start gap-2 text-xs">
                <input type="checkbox" checked={voice.remoteConsent} onChange={(e) => {
                  if (!e.target.checked) voice.stopListening();
                  voice.setRemoteConsent(e.target.checked);
                }} />
                Allow browser speech service to process microphone audio. The browser may send audio to its provider.
              </label>}
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={voice.speak} className="rounded-lg bg-slate-800 px-3 py-2">Replay question</button>
                <button type="button" disabled={!voice.supported || (!voice.localAvailable && !voice.remoteConsent)}
                  onClick={voice.listening ? voice.stopListening : voice.startListening}
                  className="rounded-lg bg-slate-800 px-3 py-2 disabled:opacity-50">
                  {voice.listening ? "Stop speaking" : "Start speaking"}
                </button>
                <button type="button" onClick={() => { voice.stopListening(); setUsedVoice(false); }}
                  className="rounded-lg bg-slate-800 px-3 py-2">Switch to typing</button>
              </div>
              <p className="text-xs">{voice.voiceMessage || (!voice.supported ? "Speech recognition unsupported. Type your answer." :
                "Edit the transcript in the answer box before submitting.")}</p>
            </div>
            <div className="flex justify-end">
              <button
                disabled={submitting || !answer.trim() || sessionData.session.status === "completed"}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 px-5 py-2.5 text-sm font-medium text-white disabled:opacity-50"
              >
                <Send className="h-4 w-4" /> {submitting ? "Evaluating..." : "Submit Answer"}
              </button>
            </div>
          </form>}
        </div>

        <div className="space-y-3">
          {turns.filter((t) => t.answer_text).slice().reverse().map((t) => (
            <div key={t.id} className="rounded-2xl border border-slate-800 bg-slate-900/50 p-5">
              <div className="text-xs text-slate-400">Turn {t.turn_index} • {t.evaluation?.mode === "local-demo" ? "Demo score" : "Score"}: {t.evaluation?.score ?? "—"}/10</div>
              <div className="mt-1 font-medium text-white">{t.question}</div>
              <p className="mt-2 text-sm text-slate-300">{t.answer_text}</p>
              {t.evaluation && (
                <div className="mt-4 space-y-2 rounded-xl border border-slate-700/70 bg-slate-950/50 p-4 text-sm">
                  <p className="font-medium text-indigo-300">{t.evaluation.verdict || "Evaluation"}</p>
                  {!!t.evaluation.strengths?.length && (
                    <div><span className="text-emerald-300">Strengths</span>
                      <ul className="list-disc pl-5 text-slate-300">{t.evaluation.strengths.map((item, i) => <li key={i}>{item}</li>)}</ul>
                    </div>
                  )}
                  {!!t.evaluation.gaps?.length && (
                    <div><span className="text-amber-300">Areas to improve</span>
                      <ul className="list-disc pl-5 text-slate-300">{t.evaluation.gaps.map((item, i) => <li key={i}>{item}</li>)}</ul>
                    </div>
                  )}
                  {t.evaluation.modelAnswerOutline && <p className="text-slate-300">Answer outline · {t.evaluation.modelAnswerOutline}</p>}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      <div className="space-y-6">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-semibold text-white">Camera & Voice</h4>
            <button onClick={permissionState === "granted" ? stopCamera : requestPermissions} disabled={permissionState === "loading"} className="inline-flex items-center gap-1.5 rounded-lg bg-slate-800 px-3 py-1.5 text-xs text-blue-300 hover:bg-slate-700 disabled:opacity-60">
              <Camera className="h-3.5 w-3.5" /> {permissionState === "granted" ? "Stop camera" : permissionState === "loading" ? "Starting…" : "Start camera"}
            </button>
          </div>
          <video ref={videoRef} autoPlay playsInline muted className="mt-3 aspect-video w-full rounded-xl bg-slate-950 object-cover" />
          <p className="mt-2 text-xs text-slate-300">{postureFeedback} Approximate local feedback, not a professional assessment. Model download requires internet.</p>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
            <h4 className="mb-3 text-sm font-semibold text-white">{hasDemoScores ? "Demo Score Trajectory" : "AI Score Trajectory"}</h4>
          <div className="h-44">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData}>
                <XAxis dataKey="turn" stroke="#94a3b8" fontSize={12} />
                <YAxis domain={[0, 10]} stroke="#94a3b8" fontSize={12} />
                <Tooltip contentStyle={{ backgroundColor: "#111c30", borderColor: "#334155", borderRadius: 12 }} />
                <Line type="monotone" dataKey="score" stroke="#8b5cf6" strokeWidth={2.5} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
