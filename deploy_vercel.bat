@echo off
title Deploy to Vercel - Apex 3D Motorcycle Studio
echo ========================================================
echo   Deploying Apex 3D Motorcycle Atelier to Vercel...
echo ========================================================
cd /d "%~dp0"

echo [1/2] Checking Vercel CLI...
npx --yes vercel --version

echo [2/2] Initiating Vercel deployment...
echo (If this is your first time, Vercel will prompt you to log in in your browser)
npx --yes vercel --prod

echo.
echo ========================================================
echo   Deployment Process Completed!
echo ========================================================
pause
