const express = require("express");
const cors = require("cors");
const { exec } = require("child_process");
const util = require("util");
const execPromise = util.promisify(exec);
const sqlite3 = require("sqlite3").verbose();
const path = require("path");
const ping = require("ping");

const app = express();

// Database setup
const dbPath = path.join(__dirname, "connectivity.db");
const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error("Error opening database:", err.message);
  } else {
    console.log("Connected to SQLite database.");
  }
});

// Middleware
app.use(cors());
app.use(express.json());

// Database helper functions
const saveTestResult = (result) => {
  return new Promise((resolve, reject) => {
    const stmt = db.prepare(`
      INSERT INTO test_results (connection_id, alias, ip, alive, time, output, timestamp)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);

    stmt.run(
      [
        null, // connection_id will be updated later
        result.alias,
        result.ip,
        result.alive,
        result.time,
        result.output,
        result.timestamp,
      ],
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
};

const updateConnectionStats = (alias, result) => {
  return new Promise((resolve, reject) => {
    db.get(
      "SELECT * FROM connection_stats WHERE alias = ?",
      [alias],
      (err, row) => {
        if (err) {
          reject(err);
          return;
        }

        const currentTime = new Date(result.timestamp);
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
              result.alive ? 1 : 0, // Store as 1 or 0 for consistent comparison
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
              result.alive ? 1 : 0, // Store as 1 or 0 for consistent comparison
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
};

// Ping helper function
const pingConnection = async (ip, alias) => {
  const res = await ping.promise.probe(ip);
  const time = typeof res.time === "number" ? res.time : -1;
  return {
    alias,
    ip,
    alive: res.alive,
    time,
    output: res.output,
    timestamp: new Date().toISOString(),
  };
};

// Ping endpoint with database and alerts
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

        // Save error result to database
        await saveTestResult(errorResult);

        // Update statistics
        await updateConnectionStats(errorResult.alias, errorResult);
      }
    }

    res.json({
      success: true,
      results,
    });
  } catch (error) {
    console.error("Ping endpoint error:", error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Get historical data from database
app.get("/api/history/:alias", (req, res) => {
  const alias = req.params.alias;
  const limit = parseInt(req.query.limit) || 100;

  db.all(
    "SELECT * FROM test_results WHERE alias = ? ORDER BY timestamp DESC LIMIT ?",
    [alias, limit],
    (err, rows) => {
      if (err) {
        res.status(500).json({ success: false, error: err.message });
      } else {
        res.json({ success: true, results: rows });
      }
    },
  );
});

// Get connection statistics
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

// Clear statistics endpoint
app.delete("/api/stats/:alias", (req, res) => {
  const alias = req.params.alias;

  db.run(
    "DELETE FROM connection_stats WHERE alias = ?",
    [alias],
    function (err) {
      if (err) {
        res.status(500).json({ success: false, error: err.message });
      } else {
        // Also delete test results for this connection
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

// Clear all statistics endpoint
app.delete("/api/stats", (req, res) => {
  db.run("DELETE FROM connection_stats", (err) => {
    if (err) {
      res.status(500).json({ success: false, error: err.message });
    } else {
      // Also delete all test results
      db.run("DELETE FROM test_results", (err2) => {
        if (err2) {
          console.error("Error deleting test results:", err2);
        }
      });
      res.json({ success: true, message: "All statistics cleared" });
    }
  });
});

// Clear statistics endpoint
app.delete("/api/stats/:alias", (req, res) => {
  const alias = req.params.alias;

  db.run(
    "DELETE FROM connection_stats WHERE alias = ?",
    [alias],
    function (err) {
      if (err) {
        res.status(500).json({ success: false, error: err.message });
      } else {
        // Also delete test results for this connection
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

// Clear all statistics endpoint
app.delete("/api/stats", (req, res) => {
  db.run("DELETE FROM connection_stats", (err) => {
    if (err) {
      res.status(500).json({ success: false, error: err.message });
    } else {
      // Also delete all test results
      db.run("DELETE FROM test_results", (err2) => {
        if (err2) {
          console.error("Error deleting test results:", err2);
        }
      });
      res.json({ success: true, message: "All statistics cleared" });
    }
  });
});

// Health check endpoint
app.get("/api/health", (req, res) => {
  res.json({ status: "OK", timestamp: new Date().toISOString() });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  console.log(`Database file: ${dbPath}`);
});
