import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { DSA_PROBLEMS } from "../server/src/data/dsaBank.js";

function equivalent(a, b) {
  if (a.trim() === b.trim()) return true;
  try { return JSON.stringify(JSON.parse(a)) === JSON.stringify(JSON.parse(b)); }
  catch { return false; }
}
for (const language of ["javascript", "python"]) {
  const executable = language === "javascript" ? process.execPath : "python";
  const available = spawnSync(executable, ["--version"], { encoding: "utf8" }).status === 0;
  test(`${language} existing starter solutions match supplied cases`, { skip: !available }, () => {
    for (const problem of DSA_PROBLEMS) {
      for (const tc of problem.testCases) {
        const encoded = Buffer.from(problem.starterCode[language]).toString("base64");
        const args = language === "javascript" ? ["-e", `eval(Buffer.from('${encoded}','base64').toString())`] :
          ["-c", problem.starterCode[language]];
        const result = spawnSync(executable, args, { input: tc.stdin, encoding: "utf8", timeout: 5000 });
        assert.equal(result.status, 0, `${problem.slug}: execution failed`);
        assert.ok(equivalent(result.stdout, tc.expected), `${problem.slug}: output mismatch`);
      }
    }
  });
}
