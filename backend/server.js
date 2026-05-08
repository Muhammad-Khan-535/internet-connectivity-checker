udconst express = require("express");
const cors = require("cors");
const { exec } = require("child_process");
const util = require("util");
const execPromise = util.promisify(exec);
const sqlite3 = require("sqlite3").verbose();
const path = require("path");
const ping = require("ping");
const nodemailer = require("nodemailer");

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
          if (row.last_status === 1) {
            // Previous status was connected
            totalConnected += timeDiff;
          } else {
            // Previous status was disconnected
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
              alias,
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

// Email configuration helper
const getEmailConfig = () => {
  return new Promise((resolve, reject) => {
    db.get(
      "SELECT * FROM email_config WHERE enabled = 1 LIMIT 1",
      [],
      (err, row) => {
        if (err) {
          reject(err);
        } else {
          resolve(row);
        }
      },
    );
  });
};

// Send email alert
const sendEmailAlert = async (alias, alertType, alertTime) => {
  try {
    const emailConfig = await getEmailConfig();
    if (!emailConfig) {
      console.log("Email alerts not configured");
      return false;
    }


    // Check if email already sent for this alert
    const existingAlert = await new Promise((resolve, reject) => {
      db.get(
        "SELECT * FROM email_alerts WHERE alias = ? AND alert_type = ? AND alert_time = ? AND email_sent = 1",
        [alias, alertType, alertTime],
        (err, row) => {
          if (err) reject(err);
          else resolve(row);
        },
      );
    });

    if (existingAlert) {
      console.log(
        `Email already sent for ${alias} ${alertType} at ${alertTime}`,
      );
      return true;
    }

    // Create transporter
    const transporter = nodemailer.createTransport({
      host: emailConfig.smtp_host,
      port: emailConfig.smtp_port,
      secure: emailConfig.smtp_port === 465, // true for 465, false for other ports
      auth: {
        user: emailConfig.smtp_user,
        pass: emailConfig.smtp_password,
      },
    });

    // Prepare email content
    const subject =
      alertType === "disconnection"
        ? `🔴 Connection Alert: ${alias} Disconnected`
        : `🟢 Connection Alert: ${alias} Reconnected`;

    const customMessage = emailConfig.custom_message
      ? emailConfig.custom_message.trim()
      : "";

    const html =
      alertType === "disconnection"
        ? `
        <h2>🔴 Connection Disconnected</h2>
        <p><strong>Connection:</strong> ${alias}</p>
        <p><strong>Status:</strong> Disconnected for more than 5 minutes</p>
        <p><strong>Time:</strong> ${new Date(alertTime).toLocaleString()}</p>
        ${customMessage ? `<p><strong>Message:</strong> ${customMessage}</p>` : ""}
        <p>Please check your network connection immediately.</p>
      `
        : `
        <h2>🟢 Connection Reconnected</h2>
        <p><strong>Connection:</strong> ${alias}</p>
        <p><strong>Status:</strong> Connection restored</p>
        <p><strong>Time:</strong> ${new Date(alertTime).toLocaleString()}</p>
        ${customMessage ? `<p><strong>Message:</strong> ${customMessage}</p>` : ""}
        <p>Your connection is back online.</p>
      `;

    // Send email
    const mailOptions = {
      from: emailConfig.from_email,
      to: emailConfig.to_email,
      subject: subject,
      html: html,
    };

    await transporter.sendMail(mailOptions);
    console.log(`Email alert sent for ${alias} ${alertType}`);

    // Update alert record
    await new Promise((resolve, reject) => {
      db.run(
        "UPDATE email_alerts SET email_sent = 1, email_sent_time = ? WHERE alias = ? AND alert_type = ? AND alert_time = ?",
        [new Date().toISOString(), alias, alertType, alertTime],
        function (err) {
          if (err) reject(err);
          else resolve();
        },
      );
    });

    return true;
  } catch (error) {
    console.error("Error sending email alert:", error);
    return false;
  }
};

// Check for 5-minute disconnection and send alerts
const checkAndSendAlerts = async (alias, result) => {
  try {
    const currentTime = new Date();

    // Get the last status change time for this connection
    const lastRecord = await new Promise((resolve, reject) => {
      db.get(
        "SELECT * FROM connection_stats WHERE alias = ?",
        [alias],
        (err, row) => {
          if (err) reject(err);
          else resolve(row);
        },
      );
    });

    if (!lastRecord) {
      return; // No previous record, skip alert check
    }

    const fiveMinutesInMs = 5 * 60 * 1000;

    // Check if connection changed from connected to disconnected
    if (!result.alive && lastRecord.last_status === 1) {
      // Connection just disconnected, record the alert time
      await new Promise((resolve, reject) => {
        db.run(
          "INSERT INTO email_alerts (alias, alert_type, alert_time, email_sent) VALUES (?, ?, ?, ?)",
          [alias, "disconnection", currentTime.toISOString(), 0],
          function (err) {
            if (err) reject(err);
            else resolve();
          },
        );
      });
    }
    // Check if disconnected for more than 5 minutes using existing total_time_disconnected
    else if (
      !result.alive &&
      lastRecord.last_status === 0 &&
      lastRecord.total_time_disconnected >= fiveMinutesInMs
    ) {
      // Check if we already have an alert for this disconnection period
      const existingAlert = await new Promise((resolve, reject) => {
        db.get(
          "SELECT * FROM email_alerts WHERE alias = ? AND alert_type = 'disconnection' AND email_sent = 0 ORDER BY alert_time DESC LIMIT 1",
          [alias],
          (err, row) => {
            if (err) reject(err);
            else resolve(row);
          },
        );
      });

      if (existingAlert) {
        await sendEmailAlert(alias, "disconnection", existingAlert.alert_time);
      }
    }
    // Check if connection reconnected after being disconnected
    else if (result.alive && lastRecord.last_status === 0) {
      // Send reconnection alert
      await new Promise((resolve, reject) => {
        db.run(
          "INSERT INTO email_alerts (alias, alert_type, alert_time, email_sent) VALUES (?, ?, ?, ?)",
          [alias, "reconnection", currentTime.toISOString(), 0],
          function (err) {
            if (err) reject(err);
            else resolve();
          },
        );
      });

      await sendEmailAlert(alias, "reconnection", currentTime.toISOString());
    }
  } catch (error) {
    console.error("Error checking alerts:", error);
  }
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

        // Check for 5-minute disconnection alerts
        await checkAndSendAlerts(result.alias, result);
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

        // Check for 5-minute disconnection alerts
        await checkAndSendAlerts(errorResult.alias, errorResult);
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
          },
        );
        res.json({ success: true, message: `Statistics cleared for ${alias}` });
      }
    },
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
          },
        );
        res.json({ success: true, message: `Statistics cleared for ${alias}` });
      }
    },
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

// Email configuration endpoints
app.get("/api/email-config", (req, res) => {
  db.get(
    "SELECT * FROM email_config WHERE enabled = 1 LIMIT 1",
    [],
    (err, row) => {
      if (err) {
        res.status(500).json({ success: false, error: err.message });
      } else {
        // Don't send password in response for security
        if (row) {
          const { smtp_password, ...configWithoutPassword } = row;
          res.json({ success: true, config: configWithoutPassword });
        } else {
          res.json({ success: true, config: null });
        }
      }
    },
  );
});

app.post("/api/email-config", async (req, res) => {
  try {
    const {
      smtp_host,
      smtp_port,
      smtp_user,
      smtp_password,
      from_email,
      to_email,
      custom_message,
      enabled,
    } = req.body;

    if (
      !smtp_host ||
      !smtp_port ||
      !smtp_user ||
      !smtp_password ||
      !from_email ||
      !to_email
    ) {
      return res.status(400).json({
        success: false,
        error: "All email configuration fields are required",
      });
    }

    // First disable all existing configs
    await new Promise((resolve, reject) => {
      db.run("UPDATE email_config SET enabled = 0", (err) => {
        if (err) reject(err);
        else resolve();
      });
    });

    // Insert or update the config
    await new Promise((resolve, reject) => {
      db.run(
        `INSERT OR REPLACE INTO email_config 
         (id, smtp_host, smtp_port, smtp_user, smtp_password, from_email, to_email, custom_message, enabled, updated_at)
         VALUES (
           COALESCE((SELECT id FROM email_config LIMIT 1), NULL),
           ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
         )`,
        [
          smtp_host,
          smtp_port,
          smtp_user,
          smtp_password,
          from_email,
          to_email,
          custom_message || null,
          enabled ? 1 : 0,
          new Date().toISOString(),
        ],
        function (err) {
          if (err) reject(err);
          else resolve();
        },
      );
    });

    res.json({
      success: true,
      message: "Email configuration saved successfully",
    });
  } catch (error) {
    console.error("Error saving email config:", error);
    res.status(500).json({ success: false, error: error.message });
  }
});

app.post("/api/test-email", async (req, res) => {
  try {
    const emailConfig = await getEmailConfig();
    if (!emailConfig) {
      return res.status(400).json({
        success: false,
        error: "Email configuration not found or disabled",
      });
    }

    // Create transporter
    const transporter = nodemailer.createTransport({
      host: emailConfig.smtp_host,
      port: emailConfig.smtp_port,
      secure: emailConfig.smtp_port === 465,
      auth: {
        user: emailConfig.smtp_user,
        pass: emailConfig.smtp_password,
      },
    });

    // Send test email
    const mailOptions = {
      from: emailConfig.from_email,
      to: emailConfig.to_email,
      subject: "📧 Email Configuration Test - Internet Connectivity Checker",
      html: `
        <h2>✅ Email Configuration Test Successful</h2>
        <p>This is a test email to verify that your email alert system is working correctly.</p>
        <p><strong>Time:</strong> ${new Date().toLocaleString()}</p>
        <p>You will receive alerts like this when your connections are disconnected for more than 5 minutes.</p>
        <hr>
        <p><em>Generated by Internet Connectivity Checker</em></p>
      `,
    };

    await transporter.sendMail(mailOptions);
    console.log("Test email sent successfully");

    res.json({
      success: true,
      message: "Test email sent successfully",
    });
  } catch (error) {
    console.error("Error sending test email:", error);
    res.status(500).json({
      success: false,
      error: "Failed to send test email: " + error.message,
    });
  }
});

// Get email alerts history
app.get("/api/email-alerts", (req, res) => {
  const limit = parseInt(req.query.limit) || 50;

  db.all(
    "SELECT * FROM email_alerts ORDER BY created_at DESC LIMIT ?",
    [limit],
    (err, rows) => {
      if (err) {
        res.status(500).json({ success: false, error: err.message });
      } else {
        res.json({ success: true, alerts: rows });
      }
    },
  );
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
