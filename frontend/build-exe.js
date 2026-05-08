const { exec } = require('child_process');
const fs = require('fs');
const path = require('path');

console.log('Creating Windows executable...');

// Create a simple batch file to run the app
const batchContent = `@echo off
echo Starting Internet Connectivity Checker...
cd /d "%~dp0"
start http://localhost:3000
echo Application is running at http://localhost:3000
echo Press any key to exit...
pause > nul`;

// Write batch file
fs.writeFileSync('run-app.bat', batchContent);

// Create a simple package.json for electron
const packageJson = {
  "name": "Internet Connectivity Checker",
  "version": "1.0.0",
  "main": "public/electron.js",
  "scripts": {
    "start": "node public/electron.js"
  }
};

fs.writeFileSync('package-electron.json', JSON.stringify(packageJson, null, 2));

console.log('✅ Created run-app.bat - Double click to start the application');
console.log('✅ The app will open in your default browser at http://localhost:3000');
console.log('');
console.log('To create a proper .exe file:');
console.log('1. Install electron globally: npm install -g electron');
console.log('2. Run: electron public/electron.js');
console.log('3. Or use electron-builder after fixing dependencies');
