import { randomBytes, randomUUID } from "node:crypto";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { createRequire } from "node:module";
import { createServer } from "node:net";
import { fileURLToPath } from "node:url";

if (!process.argv.includes("--persist")) {
  console.error("This test creates a local test account and practice records. Pass --persist to run it.");
  process.exit(1);
}

const serverDir = fileURLToPath(new URL("../server/", import.meta.url));
const require = createRequire(new URL("../server/package.json", import.meta.url));
require("dotenv").config({ path: fileURLToPath(new URL("../server/.env", import.meta.url)) });
let databaseHost;
try { databaseHost = new URL(process.env.DATABASE_URL).hostname; } catch {}
if (!["localhost", "127.0.0.1", "[::1]"].includes(databaseHost)) {
  console.error("Blocked: this test requires a loopback PostgreSQL connection.");
  process.exit(1);
}

const listener = createServer();
listener.listen(0, "127.0.0.1");
await once(listener, "listening");
const port = listener.address().port;
await new Promise((resolve) => listener.close(resolve));
const base = `http://127.0.0.1:${port}`;
let child;
let stage = "startup";

async function start() {
  child = spawn(process.execPath, ["src/index.js"], {
    cwd: serverDir,
    env: { ...process.env, PORT: String(port), GEMINI_VERIFY_ON_START: "0", GEMINI_API_KEY: "", JUDGE0_URL: "" },
    stdio: "ignore",
  });
  for (let i = 0; i < 40; i++) {
    if (child.exitCode !== null) throw new Error("Server exited");
    try {
      const response = await fetch(base + "/api/runtime", { signal: AbortSignal.timeout(1000) });
      if ((await response.json()).liveAIReady === false) return;
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error("Server did not become ready");
}

async function stop() {
  if (child && child.exitCode === null) {
    const exited = once(child, "exit");
    child.kill();
    await exited;
  }
  child = null;
}

let token = "";
async function request(path, { body, status = 200 } = {}) {
  const response = await fetch(base + path, {
    method: body === undefined ? "GET" : "POST",
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    signal: AbortSignal.timeout(10000),
  });
  if (response.status !== status) throw new Error(`Unexpected HTTP ${response.status}`);
  return response.json();
}
function check(condition) {
  if (!condition) throw new Error("Unexpected response");
}

try {
  await start();
  stage = "local demo registration";
  const email = `demo-${randomUUID()}@example.invalid`;
  const password = randomBytes(32).toString("hex");
  const account = await request("/api/auth/register", {
    status: 201, body: { fullName: "Local demo test", email, password },
  });
  token = account.token;
  check(Boolean(token));
  stage = "local login";
  const login = await request("/api/auth/login", { body: { email, password } });
  check(Boolean(login.token));
  token = login.token;

  stage = "company research unavailable state";
  await request(`/api/companies/ai-search?q=${encodeURIComponent("Local demo " + randomUUID())}`, { status: 503 });
  stage = "public company search and history";
  const research = await request("/api/companies/search?q=Google");
  check(research.company.data_status === "public-source" && research.company.citations.length > 0);
  await request("/api/companies/history", { body: { companyId: research.company.id } });
  const companyHistory = await request("/api/companies/history");
  check(companyHistory.history.some(c => c.id === research.company.id));
  stage = "practice progress";
  const practice = await request("/api/dsa/progress", {
    body: { slug: "practice-1-2", language: "cpp", solved: true, companyId: research.company.id }
  });
  check(practice.progress.self_reported_solved && practice.progress.attempts === 1);
  const progress = await request("/api/dsa/progress");
  check(progress.companyProgress.some(p => p.company_id === research.company.id && p.problem_slug === "practice-1-2"));
  check(progress.stats.byTopic.Arrays.solved >= 1);
  stage = "unavailable live interview";
  const config = { companyName: "Local test", jobRole: "Software Developer", experienceLevel: "Fresher", interviewType: "Technical", difficulty: "Medium" };
  await request("/api/interviews/sessions", { status: 503, body: { ...config, mode: "live" } });
  await request("/api/interviews/sessions", { status: 400, body: { ...config, mode: "demo" } });
  stage = "dashboard and DSA history";
  const history = await request("/api/interviews/sessions");
  check(history.summary.total === 0 && Array.isArray(history.sessions));
  const submissions = await request("/api/dsa/submissions");
  check(Array.isArray(submissions.submissions));
  await request("/api/dsa/submit", { status: 503, body: { slug: "demo", language: "python", sourceCode: "print(1)" } });

  stage = "persistence after API restart";
  await stop();
  await start();
  stage = "company and practice persistence after API restart";
  const savedCompany = await request(`/api/companies/history/${research.company.id}`);
  check(savedCompany.company.id === research.company.id);
  const savedProgress = await request("/api/dsa/progress");
  check(savedProgress.progress.some(p => p.problem_slug === "practice-1-2" && p.self_reported_solved));
  console.log("PASS: unavailable live interview, rejected demo creation, dashboard, company history, practice progress and disabled execution.");
  console.log("The local test account and practice records were retained.");
} catch {
  console.error(`FAIL: ${stage}. Any created demo records were retained.`);
  process.exitCode = 1;
} finally {
  await stop();
}
