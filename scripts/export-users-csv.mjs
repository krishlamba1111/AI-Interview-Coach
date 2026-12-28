import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { mkdir, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import path from "node:path";

const require = createRequire(new URL("../server/package.json", import.meta.url));
require("dotenv").config({ path: fileURLToPath(new URL("../server/.env", import.meta.url)), quiet: true });
const { pool } = await import("../server/src/db.js");
const exportDir = fileURLToPath(new URL("../exports/", import.meta.url));

function csvCell(value) {
  let text = String(value ?? "");
  if (/^[\s]*[=+\-@]/.test(text)) text = "'" + text;
  return '"' + text.replaceAll('"', '""') + '"';
}

try {
  const { rows } = await pool.query("SELECT full_name, email, created_at FROM users ORDER BY created_at DESC");
  const lines = [["Full name", "Email", "Registered at"], ...rows.map(row => [
    row.full_name, row.email, new Date(row.created_at).toISOString(),
  ])].map(row => row.map(csvCell).join(","));
  await mkdir(exportDir, { recursive: true });
  const file = path.join(exportDir, `registered-users-${randomUUID()}.csv`);
  await writeFile(file, "\uFEFF" + lines.join("\r\n") + "\r\n", { encoding: "utf8", flag: "wx" });
  console.log(`Exported ${rows.length} users to ${file}`);
} catch {
  console.error("Could not export users. Check that PostgreSQL is running and configured.");
  process.exitCode = 1;
} finally {
  await pool.end();
}
