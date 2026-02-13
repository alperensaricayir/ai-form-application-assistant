@echo off
echo ====================================================
echo Erasmus AI - Project Launcher
echo ====================================================

echo 1. Starting Backend (ErasmusAi.Api)...
cd backend\ErasmusAi.Api
start "ErasmusBackend" dotnet run
cd ..\..

echo 2. Starting Frontend (erasmus-ai-web)...
cd frontend\erasmus-ai-web
start "ErasmusFrontend" npm run dev
cd ..\..

echo ====================================================
echo Services are starting... Waiting 10 seconds...
echo ====================================================
timeout /t 10

echo 3. Opening Browser...
start http://localhost:5173
start http://localhost:5137/swagger

echo ====================================================
echo Project Started Successfully!
echo To stop the project, run stop_project.bat
echo ====================================================
pause
