import fs from "node:fs";
import crypto from "node:crypto";
import readline from "node:readline/promises";
import { stdin, stdout } from "node:process";

function ensureEnv(folder) {
  const envPath = `${folder}/.env`;
  const examplePath = `${folder}/.env.example`;
  if (!fs.existsSync(envPath)) {
    if (!fs.existsSync(examplePath)) throw new Error(`Missing ${examplePath}`);
    let content = fs.readFileSync(examplePath, "utf8");
    if (folder === "server") {
      content = content.replace(/^JWT_SECRET=.*$/m, `JWT_SECRET=${crypto.randomBytes(48).toString("hex")}`);
    }
    fs.writeFileSync(envPath, content, { flag: "wx" });
    console.log(`Created ${envPath}`);
  } else {
    console.log(`Kept existing ${envPath}`);
  }
}

ensureEnv("server");
ensureEnv("client");

const serverEnvPath = "server/.env";
let serverEnv = fs.readFileSync(serverEnvPath, "utf8");
if (/^GEMINI_API_KEY=(your_gemini_api_key_here|PASTE_YOUR_GEMINI_API_KEY_HERE)?$/m.test(serverEnv)) {
  const rl = readline.createInterface({ input: stdin, output: stdout });
  const key = (await rl.question("Paste your Gemini API key (press Enter to configure AI later): ")).trim();
  rl.close();
  if (key) {
    serverEnv = serverEnv.replace(/^GEMINI_API_KEY=.*$/m, `GEMINI_API_KEY=${key}`);
    fs.writeFileSync(serverEnvPath, serverEnv);
    console.log("Gemini API key saved locally in server/.env.");
  } else {
    console.log("Skipped Gemini key. Company research and live AI evaluation will remain unavailable until configured.");
  }
}
console.log("Environment files are ready.");
