@echo off
title APEX 3D Motorcycle Atelier Full-Stack Server
cd /d "%~dp0"
echo ========================================================
echo   APEX 3D MOTORCYCLE ATELIER — FULL-STACK STUDIO
echo   Backend: Node.js + Express.js + SQLite REST API
echo ========================================================
echo.
echo Starting APEX Full-Stack Server on port 3000...
echo Opening browser to http://localhost:3000/
start http://localhost:3000/
node backend/server.js
pause
