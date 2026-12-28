# AI Interview Coach

## Live interviews

New interviews use Gemini. There is no demo mode selector or simulated scoring for new sessions. Existing demo reports remain labelled and can still be viewed. If Gemini is unavailable, starting or evaluating an interview fails with an error.

The backend verifies Gemini at startup. Confirm that your Google project has billing disabled and free-tier access before setting `GEMINI_FREE_TIER_CONFIRMED=1` in the backend environment. Supported models are `gemini-3.5-flash-lite` and `gemini-2.5-flash-lite`. If verification of the latter returns 404, the backend tries the former and shows the verified model in the UI. Provider eligibility and quotas can change. Verification sends a small request.

For an existing installation, start Docker Desktop and run the following from the project directory. The database and schema should already be initialized.

```powershell
docker compose up -d --no-recreate db
docker compose ps
```

Start the API from the project directory

```powershell
npm.cmd --prefix server run dev
```

Start the frontend in another terminal with `npm --prefix client run dev`.

Offline tests

```powershell
node --test scripts/local-mode.test.mjs
```

The optional integration test creates and retains a local test account and practice records. It disables Gemini and checks unavailable interview behavior in its child process. It does not reset or delete data.

```powershell
node scripts/test-local-workflow.mjs --persist
```

A full-stack interview preparation workspace for company research, mock interviews, HR practice, coding exercises, and saved performance reports.

## Stack

React, Vite, Tailwind CSS, Node.js, Express, PostgreSQL 16, Docker Compose, Gemini, Monaco, Judge0-compatible execution, MediaPipe, and browser speech recognition.

## Features

- Search for companies by name and view source-grounded profiles when reliable research is available.
- Configure interviews by role, experience, type, and difficulty. Submit answers for evaluation and adaptive follow-ups.
- Practice the shared HR question bank, review saved sessions, and open final reports.
- View dashboard totals, assessed scores, recent feedback, and performance trends.
- Practice Python, JavaScript, C, C++ and Java in Monaco. Execution requires a configured local provider; submission history is available separately.
- Enable optional camera and microphone feedback in a supported browser.

## Setup on Windows

Install Node.js 20 or later and Docker Desktop. Start Docker Desktop before starting the database.

From the project directory, install dependencies.

```powershell
npm --prefix server ci
npm --prefix client ci
```

If environment files do not already exist, copy the examples. Do not replace existing files.

```powershell
if (!(Test-Path server/.env)) { Copy-Item server/.env.example server/.env }
if (!(Test-Path client/.env)) { Copy-Item client/.env.example client/.env }
```

Edit server/.env locally. Set DATABASE_URL to the PostgreSQL connection string, JWT_SECRET to a unique local value, and GEMINI_API_KEY to your own key. GEMINI_MODEL is optional. Set JUDGE0_URL to your compatible execution provider and JUDGE0_KEY if required. The client can set VITE_API_URL when the API is not at http://localhost:4000. Keep credentials in the server environment.

For a new, empty database, start PostgreSQL and apply the schema. Skip schema application for an initialized installation.

```powershell
docker compose up -d db
Get-Content server/sql/schema.sql | docker compose exec -T db psql -v ON_ERROR_STOP=1 -U postgres -d ai_interview_coach
```

The schema uses conditional table and index creation. Existing installations should back up their database and review schema compatibility before applying changes.

Start the API and frontend in separate terminals from the project directory.

```powershell
npm --prefix server run dev
```

```powershell
npm --prefix client run dev
```

Open http://localhost:5173. The API database health endpoint is http://localhost:4000/api/health.

## Export registered users to Google Sheets

For automatic sync, the backend supports a dedicated **AI Coach Users** tab. Configure a Google spreadsheet and an authorized Google service account with access to it. Keep the credentials file outside the repository. Enable the Google Sheets API for the account's Google Cloud project.

Set these variables in the backend process environment before starting it:

```text
GOOGLE_SHEETS_SYNC_ENABLED=1
GOOGLE_SHEETS_SPREADSHEET_ID=the_id_between_d_and_edit_in_the_sheet_url
GOOGLE_APPLICATION_CREDENTIALS=absolute_path_to_the_local_credentials_file
```

The backend syncs names, emails and registration dates on startup, after registration and every minute while running. Failed attempts retry on the next interval. The app manages columns A–C in the dedicated tab. Passwords and password hashes are never included. Without the configuration above, no Sheets requests are made.

For a one-time import, use the CSV export below.

With PostgreSQL running, run `node scripts/export-users-csv.mjs` from the project folder. It creates a CSV in `exports/` containing names, emails and registration dates. This folder is excluded from Git.

In Google Sheets, choose **File → Import → Upload** and select the CSV. The export is a snapshot and does not update automatically.

## Checks

```powershell
npm --prefix server run check
npm --prefix client run build
docker compose ps
```

## Integration notes

AI evaluations require a configured Gemini key and a verified model. Company search uses public sources. If Gemini is unavailable, evaluations are not replaced with simulated scores. Provider billing and quotas depend on the Google project.

Code submissions are sent to the configured Judge0-compatible provider. Availability and supported language IDs depend on that provider. AI review requires Gemini separately.

Camera and microphone features require browser permission and localhost or HTTPS. MediaPipe downloads model assets on demand. Speech recognition support varies by browser.

## Demo checklist

Verify the health endpoint, sign in, start a live interview, submit an answer, finish the session, and open its report from the dashboard. Explore the HR bank and DSA problems. Code execution requires a configured local provider. Check that saved sessions remain after restarting the application.
# Company research and practice additions

Company search uses Wikipedia summaries and available Wikidata facts. Source links and retrieval dates are displayed. Public source results may include similarly named organizations. Company-specific interview questions and technology stacks are not inferred from a company name.

For an existing database, apply the practice migrations from the server directory after starting PostgreSQL.

```powershell
Set-Location server
node ../scripts/apply-practice-migrations.mjs
Set-Location ..
```

The migration adds company history and practice progress tables and extends the submission language check. It preserves existing rows. New installations can use the updated schema.

The DSA bank includes 850 parameterized variants across 17 algorithm families, plus the existing problems. These are practice variants, not 850 independently authored algorithms or verified company interview questions. Difficulty tiers are approximate. Progress marked self-solved is self-reported. Actual execution results require a configured Judge0 provider and the existing live-mode opt-in.

Camera analysis runs in the browser after permission is granted. Model and WebAssembly files are downloaded from public hosts. Feedback is approximate and does not measure gaze, emotion or personality. Speech recognition uses on-device processing where the browser exposes it. Otherwise the user must explicitly opt in to the browser speech service, which may process audio remotely. Typing remains available.

Run the local checks from the project root.

```powershell
node --test scripts/local-mode.test.mjs scripts/practice-features.test.mjs scripts/dsa-starters.test.mjs
npm.cmd --prefix server run check
npm.cmd --prefix client run build
```

The integration test creates and retains a labelled test account and session. It requires a running local PostgreSQL instance.

```powershell
node scripts/test-local-workflow.mjs --persist
```
# Gemini availability

Live sessions require successful Gemini verification. Legacy demo sessions retain their original labels and are read-only.

If startup verification fails, check the model, quota and project status. After signing in, use **Verify free Gemini** to retry. Keep the key in the backend environment.

Google Search grounding is excluded from free-only requests. Company lookup continues through public Wikipedia and Wikidata sources. Gemini text summaries and code reviews are separate user-requested actions.

Code execution stays unavailable until an operator confirms an existing local provider using `JUDGE0_FREE_TIER_CONFIRMED=1` and configures a loopback `JUDGE0_URL`. No provider is installed or verified by this application.

Current model prices and eligibility can change. See [Google pricing](https://ai.google.dev/gemini-api/docs/pricing) and [billing](https://ai.google.dev/gemini-api/docs/billing).
