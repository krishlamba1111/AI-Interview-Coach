import test from "node:test";
import assert from "node:assert/strict";
import { getRuntimeStatus, getGeminiConfiguration, recordGeminiVerification } from "../server/src/runtimeMode.js";
import { evaluateInterviewTurn, GeminiUnavailable } from "../server/src/services/geminiService.js";

test("unverified live evaluation fails without returning a demo score", async () => {
  recordGeminiVerification(false);
  await assert.rejects(
    evaluateInterviewTurn({ mode: "live", answer: "Example answer", history: [], currentDifficulty: "Easy" }),
    GeminiUnavailable
  );
  assert.equal(getRuntimeStatus().liveAIReady, false);
});

test("free-tier confirmation is required before verification", () => {
  const previous = process.env.GEMINI_FREE_TIER_CONFIRMED;
  try {
    delete process.env.GEMINI_FREE_TIER_CONFIRMED;
    assert.ok(getGeminiConfiguration().reason);
  } finally {
    if (previous === undefined) delete process.env.GEMINI_FREE_TIER_CONFIRMED;
    else process.env.GEMINI_FREE_TIER_CONFIRMED = previous;
  }
});
