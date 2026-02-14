@echo off
echo ====================================================
echo Erasmus AI - Project Stopper
echo ====================================================

echo 1. Stopping Backend Services...
taskkill /FI "WINDOWTITLE eq ErasmusBackend*" /T /F
taskkill /FI "WINDOWTITLE eq ErasmusFrontend*" /T /F

echo 2. Cleaning up processes...
echo NOTE: This attempts to close any lingering dotnet/node processes.
taskkill /IM dotnet.exe /F 2>nul
taskkill /IM node.exe /F 2>nul

echo ====================================================
echo Services have been stopped.
echo ====================================================
pause
