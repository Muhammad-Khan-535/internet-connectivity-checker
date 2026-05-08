@echo off
echo Starting Internet Connectivity Checker...
cd /d "%~dp0"
start http://localhost:3000
echo Application is running at http://localhost:3000
echo Press any key to exit...
pause > nul