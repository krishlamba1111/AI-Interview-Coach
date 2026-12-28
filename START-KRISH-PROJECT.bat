@echo off
setlocal
cd /d "%~dp0"
title Krish Project - Setup and Start

echo ================================================
echo          KRISH PROJECT - FIRST START
echo ================================================

where node >nul 2>nul || (echo ERROR: Install Node.js 20+ first: https://nodejs.org/ & pause & exit /b 1)
where npm >nul 2>nul || (echo ERROR: npm was not found. Reinstall Node.js. & pause & exit /b 1)
where docker >nul 2>nul || (echo ERROR: Install and start Docker Desktop first: https://www.docker.com/products/docker-desktop/ & pause & exit /b 1)

echo [1/6] Preparing environment files...
node scripts\bootstrap.mjs || (echo Environment setup failed.& pause & exit /b 1)

echo [2/6] Starting PostgreSQL with Docker...
docker compose up -d db || (echo Could not start PostgreSQL. Ensure Docker Desktop is running.& pause & exit /b 1)

echo [3/6] Installing backend dependencies (first run only)...
if not exist server\node_modules\express npm --prefix server install || (echo Backend dependency installation failed.& pause & exit /b 1)

echo [4/6] Installing frontend dependencies (first run only)...
if not exist client\node_modules\vite npm --prefix client install || (echo Frontend dependency installation failed.& pause & exit /b 1)

echo [5/6] Waiting for PostgreSQL...
set /a tries=0
:waitdb
set /a tries+=1
docker compose exec -T db pg_isready -U postgres -d ai_interview_coach >nul 2>nul
if not errorlevel 1 goto dbready
if %tries% GEQ 30 (echo PostgreSQL did not become ready.& pause & exit /b 1)
timeout /t 2 /nobreak >nul
goto waitdb
:dbready

echo Applying database schema...
type server\sql\schema.sql | docker compose exec -T db psql -v ON_ERROR_STOP=1 -U postgres -d ai_interview_coach
if errorlevel 1 (echo Database schema setup failed.& pause & exit /b 1)

echo [6/6] Running source checks and frontend production build...
npm --prefix server run check || (echo Backend source checks failed.& pause & exit /b 1)
npm --prefix client run build || (echo Frontend production build failed. Review the errors above.& pause & exit /b 1)

echo Starting backend and frontend development servers...
start "Krish Project - API" cmd /k "cd /d ""%~dp0server"" && npm run dev"
start "Krish Project - Web App" cmd /k "cd /d ""%~dp0client"" && npm run dev"

echo.
echo App: http://localhost:5173
echo API health: http://localhost:4000/api/health
echo.
echo IMPORTANT: Add a valid GEMINI_API_KEY in server\.env and restart the API for AI features.
echo Judge0 uses the configured public CE endpoint by default; availability/rate limits depend on that service.
pause
