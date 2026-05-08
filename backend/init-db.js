const sqlite3 = require("sqlite3").verbose();
const path = require("path");

// Create database file path
const dbPath = path.join(__dirname, "connectivity.db");

// Initialize database
const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error("Error opening database:", err.message);
  } else {
    console.log("Connected to SQLite database.");
  }
});

// Create tables
db.serialize(() => {
  // Connections table
  db.run(
    `CREATE TABLE IF NOT EXISTS connections (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    alias TEXT NOT NULL,
    ip TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`,
    (err) => {
      if (err) {
        console.error("Error creating connections table:", err.message);
      } else {
        console.log("Connections table created or already exists.");
      }
    },
  );

  // Test results table
  db.run(
    `CREATE TABLE IF NOT EXISTS test_results (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    connection_id INTEGER,
    alias TEXT NOT NULL,
    ip TEXT NOT NULL,
    alive BOOLEAN NOT NULL,
    time INTEGER,
    output TEXT,
    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (connection_id) REFERENCES connections (id)
  )`,
    (err) => {
      if (err) {
        console.error("Error creating test_results table:", err.message);
      } else {
        console.log("Test results table created or already exists.");
      }
    },
  );

  // Connection statistics table
  db.run(
    `CREATE TABLE IF NOT EXISTS connection_stats (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    connection_id INTEGER,
    alias TEXT NOT NULL,
    total_time_connected INTEGER DEFAULT 0,
    total_time_disconnected INTEGER DEFAULT 0,
    last_status BOOLEAN,
    last_status_time DATETIME,
    total_tests INTEGER DEFAULT 0,
    successful_tests INTEGER DEFAULT 0,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (connection_id) REFERENCES connections (id)
  )`,
    (err) => {
      if (err) {
        console.error("Error creating connection_stats table:", err.message);
      } else {
        console.log("Connection stats table created or already exists.");
      }
    },
  );

  // Email configuration table
  db.run(
    `CREATE TABLE IF NOT EXISTS email_config (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    smtp_host TEXT NOT NULL,
    smtp_port INTEGER NOT NULL,
    smtp_user TEXT NOT NULL,
    smtp_password TEXT NOT NULL,
    from_email TEXT NOT NULL,
    to_email TEXT NOT NULL,
    custom_message TEXT,
    enabled BOOLEAN DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`,
    (err) => {
      if (err) {
        console.error("Error creating email_config table:", err.message);
      } else {
        console.log("Email config table created or already exists.");
      }
    },
  );

  // Email alerts tracking table
  db.run(
    `CREATE TABLE IF NOT EXISTS email_alerts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    alias TEXT NOT NULL,
    alert_type TEXT NOT NULL, -- 'disconnection' or 'reconnection'
    alert_time DATETIME NOT NULL,
    email_sent BOOLEAN DEFAULT 0,
    email_sent_time DATETIME,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`,
    (err) => {
      if (err) {
        console.error("Error creating email_alerts table:", err.message);
      } else {
        console.log("Email alerts table created or already exists.");
      }
    },
  );
});

// Close database connection
db.close((err) => {
  if (err) {
    console.error("Error closing database:", err.message);
  } else {
    console.log("Database initialization completed.");
    console.log(`Database file created at: ${dbPath}`);
  }
});
