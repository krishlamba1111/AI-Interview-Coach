import { GoogleAuth } from "google-auth-library";
import { pool } from "../db.js";

const TAB = "AI Coach Users";
const HEADER = ["Full name", "Email", "Registered at"];
const INTERVAL_MS = 60_000;
let running = false;
let pending = false;
let timer;
let auth;
let lastFailure = false;

export function sheetSyncConfigured(env = process.env) {
  return env.GOOGLE_SHEETS_SYNC_ENABLED === "1" &&
    /^[A-Za-z0-9_-]{20,}$/.test(env.GOOGLE_SHEETS_SPREADSHEET_ID || "") &&
    Boolean(env.GOOGLE_APPLICATION_CREDENTIALS);
}

export async function writeUserRowsToSheet(client, spreadsheetId, users) {
  const base = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}`;
  const request = (options) => client.request({ timeout: 15000, ...options });
  const metadata = await request({ url: base + "?fields=sheets.properties" });
  const tabs = metadata.data.sheets || [];
  const tab = tabs.find(s => s.properties?.title === TAB)?.properties;
  if (!tab) {
    await request({ url: base + ":batchUpdate", method: "POST",
      data: { requests: [{ addSheet: { properties: { title: TAB,
        gridProperties: { rowCount: Math.max(1000, users.length + 1), columnCount: 3 } } } }] } });
  } else if (tab.gridProperties?.rowCount < users.length + 1) {
    await request({ url: base + ":batchUpdate", method: "POST",
      data: { requests: [{ updateSheetProperties: { properties: { sheetId: tab.sheetId,
        gridProperties: { rowCount: users.length + 1 } }, fields: "gridProperties.rowCount" } }] } });
  }
  const range = encodeURIComponent(`'${TAB}'!A1:C`);
  const existing = await request({ url: base + "/values/" + range });
  const values = existing.data.values || [];
  if (values.length && !HEADER.every((label, i) => values[0]?.[i] === label)) {
    throw new Error("The managed tab has an unexpected header.");
  }
  if (values.length > users.length + 1) {
    throw new Error("The managed tab contains more rows than the database.");
  }
  const rows = [HEADER, ...users.map(u => [
    u.full_name, u.email, new Date(u.created_at).toISOString(),
  ])];
  if (JSON.stringify(values) === JSON.stringify(rows)) return;
  await request({
    url: base + "/values/" + encodeURIComponent(`'${TAB}'!A1`) + "?valueInputOption=RAW",
    method: "PUT",
    data: { range: `'${TAB}'!A1`, majorDimension: "ROWS", values: rows },
  });
}

export function queueUserSheetSync() {
  if (!sheetSyncConfigured()) return;
  pending = true;
  if (running) return;
  running = true;
  setImmediate(async () => {
    try {
      while (pending) {
        pending = false;
        try {
          auth ||= new GoogleAuth({ scopes: ["https://www.googleapis.com/auth/spreadsheets"] });
          const client = await auth.getClient();
          const { rows } = await pool.query(
            "SELECT full_name, email, created_at FROM users ORDER BY created_at ASC, id ASC"
          );
          await writeUserRowsToSheet(client, process.env.GOOGLE_SHEETS_SPREADSHEET_ID, rows);
          if (lastFailure) console.log("Google Sheets user sync resumed.");
          lastFailure = false;
        } catch {
          if (!lastFailure) console.warn("Google Sheets user sync failed; it will retry on the next interval.");
          lastFailure = true;
        }
      }
    } finally {
      running = false;
    }
  });
}

export function startUserSheetSync() {
  if (!sheetSyncConfigured() || timer) return;
  queueUserSheetSync();
  timer = setInterval(queueUserSheetSync, INTERVAL_MS);
  timer.unref();
}
