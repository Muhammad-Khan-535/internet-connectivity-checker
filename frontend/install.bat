@echo off
echo Installing Internet Connectivity Checker...
echo.

REM Create program directory
if not exist "%PROGRAMFILES%\Internet Connectivity Checker" (
    mkdir "%PROGRAMFILES%\Internet Connectivity Checker"
)

REM Copy files
copy "package-standalone.json" "%PROGRAMFILES%\Internet Connectivity Checker\"
copy "server.js" "%PROGRAMFILES%\Internet Connectivity Checker\"
copy "build\*" "%PROGRAMFILES%\Internet Connectivity Checker\" /E /I /Y

REM Create shortcuts
echo Creating desktop shortcut...
powershell "$WshShell = New-Object -comObject WScript.Shell; $shortcut = $WshShell.CreateShortcut('%PROGRAMFILES%\Internet Connectivity Checker\Internet Connectivity Checker.lnk'); $shortcut.TargetPath = '%PROGRAMFILES%\Internet Connectivity Checker\Internet-Connectivity-Checker.exe'; $shortcut.Save()"

REM Create Start Menu shortcut
if not exist "%APPDATA%\Microsoft\Windows\Start Menu\Programs\Internet Connectivity Checker" (
    mkdir "%APPDATA%\Microsoft\Windows\Start Menu\Programs\Internet Connectivity Checker"
)
copy "%PROGRAMFILES%\Internet Connectivity Checker\Internet Connectivity Checker.lnk" "%APPDATA%\Microsoft\Windows\Start Menu\Programs\Internet Connectivity Checker\"

echo ✅ Installation complete!
echo.
echo 📱 Find your app in Start Menu or on Desktop
echo 🌐 Opens at http://localhost:3000
echo 📱 For mobile: http://[YOUR_IP]:3000
echo.
pause
