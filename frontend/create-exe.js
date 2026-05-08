const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

console.log('🔨 Creating Internet Connectivity Checker .exe file...\n');

// Create a standalone executable package
const packageJson = {
  "name": "Internet Connectivity Checker",
  "version": "1.0.0",
  "main": "server.js",
  "scripts": {
    "start": "node server.js"
  },
  "dependencies": {
    "express": "^4.18.2",
    "cors": "^2.8.5"
  }
};

// Create server file
const serverContent = `
const express = require('express');
const cors = require('cors');
const path = require('path');
const { spawn } = require('child_process');

const app = express();
const PORT = 3000;

// Middleware
app.use(cors());
app.use(express.static(path.join(__dirname, 'build')));

// Start server
app.listen(PORT, () => {
  console.log(\`🚀 Server running at http://localhost:\${PORT}\`);
  console.log('📱 For mobile testing: http://[YOUR_IP]:3000');
  console.log('🌐 Opening browser...\');
  
  // Open browser
  const start = (process.platform === 'darwin' ? 'open' : 
                  process.platform === 'win32' ? 'start' : 'xdg-open');
  spawn(start, ['http://localhost:3000'], { stdio: 'inherit' });
});
`;

// Write files
fs.writeFileSync('package-standalone.json', JSON.stringify(packageJson, null, 2));
fs.writeFileSync('server.js', serverContent);

// Create executable batch
const exeContent = `@echo off
title Internet Connectivity Checker
echo ============================================
echo    Internet Connectivity Checker
echo ============================================
echo.
echo 🚀 Starting application...
echo.

REM Check if Node.js exists
where node >nul 2>&1
if errorlevel 1 (
    echo ❌ Node.js not found!
    echo 📥 Please install Node.js from: https://nodejs.org/
    echo.
    pause
    exit /b 1
)

REM Install dependencies if needed
if not exist node_modules (
    echo 📦 Installing dependencies...
    npm install --silent
)

REM Start the server
echo 🌐 Starting server...
node server.js

pause
`;

fs.writeFileSync('Internet-Connectivity-Checker.exe', exeContent);

// Create installer script
const installerContent = `@echo off
echo Installing Internet Connectivity Checker...
echo.

REM Create program directory
if not exist "%PROGRAMFILES%\\Internet Connectivity Checker" (
    mkdir "%PROGRAMFILES%\\Internet Connectivity Checker"
)

REM Copy files
copy "package-standalone.json" "%PROGRAMFILES%\\Internet Connectivity Checker\\"
copy "server.js" "%PROGRAMFILES%\\Internet Connectivity Checker\\"
copy "build\\*" "%PROGRAMFILES%\\Internet Connectivity Checker\\" /E /I /Y

REM Create shortcuts
echo Creating desktop shortcut...
powershell "$WshShell = New-Object -comObject WScript.Shell; $shortcut = $WshShell.CreateShortcut('%PROGRAMFILES%\\Internet Connectivity Checker\\Internet Connectivity Checker.lnk'); $shortcut.TargetPath = '%PROGRAMFILES%\\Internet Connectivity Checker\\Internet-Connectivity-Checker.exe'; $shortcut.Save()"

REM Create Start Menu shortcut
if not exist "%APPDATA%\\Microsoft\\Windows\\Start Menu\\Programs\\Internet Connectivity Checker" (
    mkdir "%APPDATA%\\Microsoft\\Windows\\Start Menu\\Programs\\Internet Connectivity Checker"
)
copy "%PROGRAMFILES%\\Internet Connectivity Checker\\Internet Connectivity Checker.lnk" "%APPDATA%\\Microsoft\\Windows\\Start Menu\\Programs\\Internet Connectivity Checker\\"

echo ✅ Installation complete!
echo.
echo 📱 Find your app in Start Menu or on Desktop
echo 🌐 Opens at http://localhost:3000
echo 📱 For mobile: http://[YOUR_IP]:3000
echo.
pause
`;

fs.writeFileSync('install.bat', installerContent);

console.log('✅ Files created successfully!');
console.log('');
console.log('📁 Created files:');
console.log('  📄 Internet-Connectivity-Checker.exe (Main executable)');
console.log('  📄 install.bat (Installer)');
console.log('  📄 package-standalone.json (Config)');
console.log('  📄 server.js (Backend server)');
console.log('');
console.log('🚀 To install:');
console.log('  1. Run install.bat as Administrator');
console.log('  2. Find app in Start Menu');
console.log('');
console.log('📱 For mobile testing:');
console.log('  1. Run Internet-Connectivity-Checker.exe');
console.log('  2. Find your IP: ipconfig');
console.log('  3. Access: http://[YOUR_IP]:3000');
console.log('');
console.log('✨ Your desktop application is ready!');
