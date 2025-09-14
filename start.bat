@echo off
title Frontend + Backend Runner

:: Start backend server minimized
echo Starting backend...
start "Backend" /min cmd /k "cd backend && node server.js"

:: Wait for backend to start
timeout /t 2 >nul

:: Start frontend server using http-server (from node_modules)
echo Starting frontend...
start "Frontend" /min cmd /k "cd frontend && npm run dev"

:: Wait briefly to ensure frontend has started
timeout /t 2 >nul

:: Open frontend in default browser
start http://localhost:5173/

exit
