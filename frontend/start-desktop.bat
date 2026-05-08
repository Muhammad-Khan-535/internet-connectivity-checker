@echo off
echo ============================================
echo    Internet Connectivity Checker
echo ============================================
echo.
echo Starting application...
echo.

REM Check if Node.js is installed
node --version >nul 2>&1
if errorlevel 1 (
    echo ERROR: Node.js is not installed!
    echo Please install Node.js from https://nodejs.org/
    pause
    exit /b 1
)

echo Node.js detected
echo.

REM Start React development server
echo Starting React server...
start /B cmd /k "npm start"

REM Wait a moment for server to start
timeout /t 5 >nul

REM Open browser with the application
echo Opening application in browser...
start http://localhost:3000

echo.
echo ============================================
echo Application is running at:
echo http://localhost:3000
echo ============================================
echo.
echo To test on mobile:
echo 1. Connect phone to same WiFi
echo 2. Open browser on phone
echo 3. Go to: http://[YOUR_COMPUTER_IP]:3000
echo.
echo Press Ctrl+C to stop the server
echo ============================================

REM Keep the window open
pause
