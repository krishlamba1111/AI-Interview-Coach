import test from "node:test";
import assert from "node:assert/strict";
import { mediaFailureMessage } from "../client/src/hooks/mediaFeedback.js";

process.env.LOCAL_DEMO_MODE = "1";
const service = await import("../server/src/services/geminiService.js");
const { isGeminiReady, recordGeminiVerification } = await import("../server/src/runtimeMode.js");

test("live AI is unavailable until verified", () => {
  recordGeminiVerification(false);
  assert.equal(isGeminiReady(), false);
});

test("demo mode never supplies company research", async () => {
  const result = await service.researchCompanyWithGrounding("Local test");
  assert.equal(result.foundReliableInfo, false);
  assert.deepEqual(result.citations, []);
  assert.match(result.statusMessage, /free-only/i);
});

test("unavailable AI never produces a simulated evaluation or report", async () => {
  await assert.rejects(service.evaluateInterviewTurn({
    answer: "Example answer", history: [], currentDifficulty: "Medium",
  }), service.GeminiUnavailable);
  await assert.rejects(service.generateFinalReport({
    session: { summary: { mode: "demo" } },
    turns: [{ category: "Technical", answer_text: "test", evaluation: { mode: "local-demo", score: 2 } }],
  }), service.GeminiUnavailable);
});

test("media failures offer a typed-answer fallback", () => {
  for (const name of ["NotAllowedError", "NotFoundError", "NotReadableError", "UnknownError"]) {
    assert.match(mediaFailureMessage({ name }), /type your answers/i);
  }
});
