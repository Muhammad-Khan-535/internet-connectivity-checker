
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
  console.log(`🚀 Server running at http://localhost:${PORT}`);
  console.log('📱 For mobile testing: http://[YOUR_IP]:3000');
  console.log('🌐 Opening browser...');
  
  // Open browser
  const start = (process.platform === 'darwin' ? 'open' : 
                  process.platform === 'win32' ? 'start' : 'xdg-open');
  spawn(start, ['http://localhost:3000'], { stdio: 'inherit' });
});
