@echo off
echo Starting Internet Connectivity Checker...
echo.

echo Starting backend server...
start "Backend Server" cmd /k "cd backend && npm start"

echo Starting frontend server...
start "Frontend Server" cmd /k "cd frontend && npm start"

echo.
echo Application is starting...
echo Frontend will open in your default browser at http://localhost:3000
echo Backend server is running at http://localhost:5000
echo.

timeout /t 3 >nul
start http://localhost:3000

echo Press any key to close this window...
pause >nul
