@echo off
echo Starting Internet Connectivity Checker...
echo.

REM Start backend server
start "Backend Server" cmd /k "cd /d %~dp0backend && node server.js"

REM Wait a moment for backend to start
timeout /t 3 /nobreak >nul

REM Start frontend
start "Frontend" cmd /k "cd /d %~dp0frontend && npm start"

echo Application is starting...
echo Frontend will open in your default browser at http://localhost:3000
echo Backend server is running at http://localhost:5000
echo.
echo Press any key to close this window...
pause >nul
