const express = require('express');
const { exec } = require('child_process');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs');

// Database setup
const dbPath = path.join(__dirname, 'backend', 'connectivity.db');
const db = new sqlite3.Database(dbPath);

// Initialize database tables
function initializeDatabase() {
  db.serialize(() => {
    // Connections table
    db.run(`
      CREATE TABLE IF NOT EXISTS connections (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        alias TEXT NOT NULL,
        ip TEXT NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Test results table
    db.run(`
      CREATE TABLE IF NOT EXISTS test_results (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        alias TEXT NOT NULL,
        ip TEXT NOT NULL,
        alive BOOLEAN NOT NULL,
        time INTEGER NOT NULL,
        output TEXT NOT NULL,
        timestamp DATETIME NOT NULL
      )
    `);

    // Connection statistics table
    db.run(`
      CREATE TABLE IF NOT EXISTS connection_stats (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        connection_id INTEGER,
        alias TEXT NOT NULL UNIQUE,
        total_time_connected INTEGER DEFAULT 0,
        total_time_disconnected INTEGER DEFAULT 0,
        last_status INTEGER,
        last_status_time DATETIME,
        total_tests INTEGER DEFAULT 0,
        successful_tests INTEGER DEFAULT 0,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);
  });
}

// Initialize database
initializeDatabase();

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, 'frontend', 'build')));

// Ping function
function pingConnection(ip, alias) {
  return new Promise((resolve, reject) => {
    const command = process.platform === 'win32' 
      ? `ping -n 1 ${ip}`
      : `ping -c 1 ${ip}`;

    exec(command, (error, stdout, stderr) => {
      const timeMatch = stdout.match(/time[<=<](\d+)ms/);
      const time = timeMatch ? parseInt(timeMatch[1]) : -1;
      const alive = !error && time !== -1;

      resolve({
        alias,
        ip,
        alive,
        time,
        output: stdout,
        timestamp: new Date().toISOString(),
      });
    });
  });
}

// Save test result
function saveTestResult(result) {
  return new Promise((resolve, reject) => {
    const stmt = db.prepare(`
      INSERT INTO test_results (alias, ip, alive, time, output, timestamp)
      VALUES (?, ?, ?, ?, ?, ?)
    `);

    stmt.run(
      [result.alias, result.ip, result.alive, result.time, result.output, result.timestamp],
      function (err) {
        if (err) {
          reject(err);
        } else {
          resolve(this.lastID);
        }
      },
    );
    stmt.finalize();
  });
}

// Update connection statistics
async function updateConnectionStats(alias, result) {
  return new Promise((resolve, reject) => {
    const currentTime = new Date();

    db.get(
      "SELECT * FROM connection_stats WHERE alias = ?",
      [alias],
      async (err, row) => {
        if (err) {
          reject(err);
          return;
        }

        let totalConnected = row ? row.total_time_connected : 0;
        let totalDisconnected = row ? row.total_time_disconnected : 0;
        let totalTests = row ? row.total_tests : 0;
        let successfulTests = row ? row.successful_tests : 0;

        totalTests += 1;
        if (result.alive) {
          successfulTests += 1;
        }

        // Calculate time difference if we have previous status
        if (row && row.last_status_time) {
          const lastStatusTime = new Date(row.last_status_time);
          const timeDiff = currentTime - lastStatusTime;

          // Add time to the previous status duration
          if (row.last_status === 1) { // Previous status was connected
            totalConnected += timeDiff;
          } else { // Previous status was disconnected
            totalDisconnected += timeDiff;
          }
        }

        if (row) {
          // Update existing record
          const stmt = db.prepare(`
            UPDATE connection_stats 
            SET total_time_connected = ?, total_time_disconnected = ?, 
                last_status = ?, last_status_time = ?, total_tests = ?, 
                successful_tests = ?, updated_at = ?
            WHERE alias = ?
          `);

          stmt.run(
            [
              totalConnected,
              totalDisconnected,
              result.alive ? 1 : 0, // Store as 1 or 0
              currentTime.toISOString(),
              totalTests,
              successfulTests,
              currentTime.toISOString(),
              alias
            ],
            function (err) {
              if (err) {
                reject(err);
              } else {
                resolve({
                  totalConnected,
                  totalDisconnected,
                  totalTests,
                  successfulTests,
                  lastStatus: result.alive ? 1 : 0,
                  lastStatusTime: currentTime,
                });
              }
            },
          );
          stmt.finalize();
        } else {
          // Insert new record
          const stmt = db.prepare(`
            INSERT INTO connection_stats 
            (connection_id, alias, total_time_connected, total_time_disconnected, 
             last_status, last_status_time, total_tests, successful_tests, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
          `);

          stmt.run(
            [
              null,
              alias,
              totalConnected,
              totalDisconnected,
              result.alive ? 1 : 0, // Store as 1 or 0
              currentTime.toISOString(),
              totalTests,
              successfulTests,
              currentTime.toISOString(),
            ],
            function (err) {
              if (err) {
                reject(err);
              } else {
                resolve({
                  totalConnected,
                  totalDisconnected,
                  totalTests,
                  successfulTests,
                  lastStatus: result.alive ? 1 : 0,
                  lastStatusTime: currentTime,
                });
              }
            },
          );
          stmt.finalize();
        }
      },
    );
  });
}

// API Routes
app.post("/api/ping", async (req, res) => {
  try {
    const { connections } = req.body;
    const results = [];

    for (const connection of connections) {
      if (!connection.selected || !connection.ip) continue;

      try {
        const result = await pingConnection(connection.ip, connection.alias);
        results.push(result);

        // Save to database
        await saveTestResult(result);

        // Update statistics
        await updateConnectionStats(result.alias, result);
      } catch (error) {
        console.error(`Error testing ${connection.alias}:`, error);
        const errorResult = {
          alias: connection.alias,
          ip: connection.ip,
          alive: false,
          time: -1,
          output: error.message,
          timestamp: new Date().toISOString(),
        };
        results.push(errorResult);

        // Save error result
        await saveTestResult(errorResult);
        await updateConnectionStats(errorResult.alias, errorResult);
      }
    }

    res.json({ success: true, results });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.get("/api/stats/:alias", (req, res) => {
  const alias = req.params.alias;

  db.get(
    "SELECT * FROM connection_stats WHERE alias = ?",
    [alias],
    (err, row) => {
      if (err) {
        res.status(500).json({ success: false, error: err.message });
      } else {
        res.json({ success: true, stats: row });
      }
    },
  );
});

// Clear statistics endpoints
app.delete("/api/stats/:alias", (req, res) => {
  const alias = req.params.alias;

  db.run(
    "DELETE FROM connection_stats WHERE alias = ?",
    [alias],
    function (err) {
      if (err) {
        res.status(500).json({ success: false, error: err.message });
      } else {
        db.run(
          "DELETE FROM test_results WHERE alias = ?",
          [alias],
          function (err2) {
            if (err2) {
              console.error("Error deleting test results:", err2);
            }
          }
        );
        res.json({ success: true, message: `Statistics cleared for ${alias}` });
      }
    }
  );
});

app.delete("/api/stats", (req, res) => {
  db.run("DELETE FROM connection_stats", (err) => {
    if (err) {
      res.status(500).json({ success: false, error: err.message });
    } else {
      db.run("DELETE FROM test_results", (err2) => {
        if (err2) {
          console.error("Error deleting test results:", err2);
        }
      });
      res.json({ success: true, message: "All statistics cleared" });
    }
  });
});

app.get("/api/health", (req, res) => {
  res.json({ status: "OK", timestamp: new Date().toISOString() });
});

// Serve React app
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'frontend', 'build', 'index.html'));
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Internet Connectivity Checker running on port ${PORT}`);
  console.log(`Database file: ${dbPath}`);
  console.log(`Opening browser at http://localhost:${PORT}`);
});

// Browser auto-open disabled - please open http://localhost:5000 manually
console.log(`\n🌐 Please open your browser and go to: http://localhost:${PORT}`);
console.log(`📊 Application is ready to use!`);
