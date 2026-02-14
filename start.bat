@echo off
setlocal enabledelayedexpansion

echo ====================================================
echo Erasmus AI - Project Launcher
echo ====================================================

:: 1. Check Prerequisites
echo [1/5] Checking prerequisites...

where dotnet >nul 2>nul
if %errorlevel% neq 0 (
    echo ERROR: .NET SDK is not installed or not in PATH.
    echo Please install .NET 8 SDK from https://dotnet.microsoft.com/download
    pause
    exit /b 1
)

where npm >nul 2>nul
if %errorlevel% neq 0 (
    echo ERROR: Node.js/npm is not installed or not in PATH.
    echo Please install Node.js from https://nodejs.org/
    pause
    exit /b 1
)

:: 2. Setup Backend
echo [2/5] Setting up Backend...
if not exist "backend\ErasmusAi.Api\ErasmusAi.Api.csproj" (
    echo ERROR: Backend project file not found at backend\ErasmusAi.Api\ErasmusAi.Api.csproj
    pause
    exit /b 1
)

:: 3. Setup Frontend
echo [3/5] Setting up Frontend...
if not exist "frontend\erasmus-ai-web\package.json" (
    echo ERROR: Frontend package.json not found at frontend\erasmus-ai-web\package.json
    pause
    exit /b 1
)

if not exist "frontend\erasmus-ai-web\node_modules" (
    echo Node_modules not found. Installing dependencies...
    pushd frontend\erasmus-ai-web
    call npm install
    if !errorlevel! neq 0 (
        echo ERROR: npm install failed.
        popd
        pause
        exit /b 1
    )
    popd
)

:: 4. Start Services
echo [4/5] Starting Services...

:: Start Backend
echo    - Starting Backend API...
start "ErasmusBackend" /D "backend\ErasmusAi.Api" dotnet run --launch-profile "https"

:: Start Frontend
echo    - Starting Frontend Web App...
start "ErasmusFrontend" /D "frontend\erasmus-ai-web" npm run dev

:: 5. Launch Browser
echo [5/5] Waiting for services to initialize...
echo    - Waiting 8 seconds...
timeout /t 8 /nobreak >nul

echo    - Opening Browser...
start http://localhost:5173

echo ====================================================
echo Project Started Successfully!
echo.
echo Backend API: https://localhost:7132/swagger (or http://localhost:5137/swagger)
echo Frontend UI: http://localhost:5173
echo.
echo To stop the project, run stop.bat
echo ====================================================
pause
