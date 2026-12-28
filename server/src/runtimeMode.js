// Free eligibility is an account property. An API key alone cannot establish it.
const FREE_MODELS = new Set(["gemini-2.5-flash-lite", "gemini-3.5-flash-lite"]);
let verified = false;
let failure = "";
let verifiedModel = "";

export function getGeminiConfiguration() {
  const model = process.env.GEMINI_MODEL || "gemini-2.5-flash-lite";
  if (!process.env.GEMINI_API_KEY?.trim()) return { model, reason: "Gemini key is not configured." };
  if (!FREE_MODELS.has(model)) return { model, reason: "Configured model is outside the supported free-tier model list." };
  if (process.env.GEMINI_FREE_TIER_CONFIRMED !== "1")
    return { model, reason: "Free-tier account eligibility has not been confirmed by the operator." };
  return { model: verifiedModel || model, reason: "" };
}

export function getRuntimeStatus() {
  const config = getGeminiConfiguration();
  const executionConfigured = hasFreeExecutionProvider();
  return {
    liveAIReady: isGeminiReady(),
    gemini: { model: config.model, status: config.reason ? "unconfigured" : verified ? "verified" : "unverified",
      reason: config.reason || failure || (verified ? "" : "Gemini connection has not been verified.") },
    execution: { status: executionConfigured ? "configured-unverified" : "unavailable",
      reason: executionConfigured ? "Provider configured; execution has not been verified." : "No confirmed free execution provider is configured." },
  };
}

export function recordGeminiVerification(ok, reason = "", model = "") {
  verified = ok;
  failure = reason;
  if (ok && FREE_MODELS.has(model)) verifiedModel = model;
}

export function isGeminiReady() { return verified && !getGeminiConfiguration().reason; }
export function hasFreeExecutionProvider() {
  if (process.env.JUDGE0_FREE_TIER_CONFIRMED !== "1") return false;
  try {
    const url = new URL(process.env.JUDGE0_URL);
    return ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) && ["http:", "https:"].includes(url.protocol);
  } catch { return false; }
}
