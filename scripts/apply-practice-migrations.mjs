import { readFile } from "node:fs/promises";
import { pool } from "../server/src/db.js";

const client = await pool.connect();
try {
  await client.query("BEGIN");
  for (const name of ["company-history.sql", "practice-progress.sql"]) {
    await client.query(await readFile(new URL(`../server/sql/${name}`, import.meta.url), "utf8"));
  }
  await client.query("COMMIT");
  console.log("Practice migrations applied.");
} catch {
  await client.query("ROLLBACK");
  console.error("Practice migrations failed; no changes committed.");
  process.exitCode = 1;
} finally {
  client.release();
  await pool.end();
}
