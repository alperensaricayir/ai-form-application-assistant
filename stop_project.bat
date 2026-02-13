@echo off
echo ====================================================
echo Erasmus AI - Project Stopper
echo ====================================================

echo 1. Stopping Backend (ErasmusAi.Api)...
taskkill /FI "WINDOWTITLE eq ErasmusBackend*" /T /F
taskkill /IM dotnet.exe /F 2>nul

echo 2. Stopping Frontend (erasmus-ai-web)...
taskkill /FI "WINDOWTITLE eq ErasmusFrontend*" /T /F
taskkill /IM node.exe /F 2>nul

echo ====================================================
echo Services have been stopped.
echo ====================================================
pause
