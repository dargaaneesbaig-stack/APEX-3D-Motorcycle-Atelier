@echo off
title Apex 3D Motorcycle Studio - Localhost Server
echo ========================================================
echo   Launching Apex 3D Motorcycle Atelier on Localhost...
echo ========================================================
cd /d "%~dp0"

where node >nul 2>nul
if %ERRORLEVEL% equ 0 (
    echo [OK] Node.js detected. Starting server...
    start http://localhost:3000/
    node server.js
    pause
    exit /b
)

where python >nul 2>nul
if %ERRORLEVEL% equ 0 (
    echo [OK] Python detected. Starting server...
    start http://localhost:3000/
    python server.py
    pause
    exit /b
)

echo [INFO] Opening directly in default browser...
start index.html
pause
