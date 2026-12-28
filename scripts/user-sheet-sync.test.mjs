import test from "node:test";
import assert from "node:assert/strict";
import { sheetSyncConfigured, writeUserRowsToSheet } from "../server/src/services/userSheetSync.js";

const user = { full_name: "Example User", email: "example@example.invalid", created_at: "2026-01-01T00:00:00Z" };
const id = "example_spreadsheet_id_123";

test("sync requires explicit configuration", () => {
  assert.equal(sheetSyncConfigured({}), false);
  assert.equal(sheetSyncConfigured({ GOOGLE_SHEETS_SYNC_ENABLED: "1",
    GOOGLE_SHEETS_SPREADSHEET_ID: id, GOOGLE_APPLICATION_CREDENTIALS: "local-file" }), true);
});

test("creates a managed tab and writes only the requested fields as raw values", async () => {
  const calls = [];
  const client = { async request(options) {
    calls.push(options);
    if (options.url.includes("?fields=")) return { data: { sheets: [] } };
    return { data: {} };
  } };
  await writeUserRowsToSheet(client, id, [user]);
  assert.equal(calls[1].data.requests[0].addSheet.properties.title, "AI Coach Users");
  const write = calls.at(-1);
  assert.equal(write.method, "PUT");
  assert.match(write.url, /valueInputOption=RAW/);
  assert.deepEqual(write.data.values, [
    ["Full name", "Email", "Registered at"],
    ["Example User", "example@example.invalid", "2026-01-01T00:00:00.000Z"],
  ]);
});

test("refuses to overwrite an unexpected tab", async () => {
  const calls = [];
  const client = { async request(options) {
    calls.push(options);
    return options.url.includes("?fields=")
      ? { data: { sheets: [{ properties: { title: "AI Coach Users", sheetId: 1 } }] } }
      : { data: { values: [["Other data"]] } };
  } };
  await assert.rejects(writeUserRowsToSheet(client, id, [user]), /unexpected header/);
  assert.equal(calls.some(c => c.method === "PUT"), false);
});

test("skips writes when the sheet already matches", async () => {
  const calls = [];
  const client = { async request(options) {
    calls.push(options);
    return options.url.includes("?fields=")
      ? { data: { sheets: [{ properties: { title: "AI Coach Users", sheetId: 1 } }] } }
      : { data: { values: [["Full name", "Email", "Registered at"],
        ["Example User", "example@example.invalid", "2026-01-01T00:00:00.000Z"]] } };
  } };
  await writeUserRowsToSheet(client, id, [user]);
  assert.equal(calls.some(c => c.method === "PUT"), false);
});
