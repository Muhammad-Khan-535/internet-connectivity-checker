import React, { useState, useEffect, useRef } from "react";
import { jsPDF } from "jspdf";
import { fetchStats } from "./fetchStats.js";
import "./App.css";

function App() {
  const [connections, setConnections] = useState([
    { id: 1, alias: "", ip: "", selected: true },
    { id: 2, alias: "", ip: "", selected: false },
    { id: 3, alias: "", ip: "", selected: false },
  ]);

  const [results, setResults] = useState({});
  const [allResults, setAllResults] = useState({}); // Store all test results for each connection
  const [connectionStats, setConnectionStats] = useState({}); // Track uptime/downtime for each connection
  const [activeTab, setActiveTab] = useState(0);
  const [isMonitoring, setIsMonitoring] = useState(false);
  const [monitoringInterval, setMonitoringInterval] = useState(5); // seconds
  const [currentPage, setCurrentPage] = useState(1);
  const [resultsPerPage, setResultsPerPage] = useState(30);
  const [scanHistory, setScanHistory] = useState([]);
  const intervalRef = useRef(null);

  // Email configuration state
  const [emailConfig, setEmailConfig] = useState(null);
  const [showEmailSettings, setShowEmailSettings] = useState(false);
  const [emailForm, setEmailForm] = useState({
    smtp_host: "",
    smtp_port: "587",
    smtp_user: "",
    smtp_password: "",
    from_email: "",
    to_email: "",
    custom_message: "",
    enabled: false,
  });
  const [emailAlerts, setEmailAlerts] = useState([]);

  const handleConnectionChange = (id, field, value) => {
    setConnections((prev) =>
      prev.map((conn) => (conn.id === id ? { ...conn, [field]: value } : conn)),
    );
  };

  const addConnection = () => {
    const newId = Math.max(...connections.map((conn) => conn.id), 0) + 1;

    setConnections((prev) => [
      ...prev,
      {
        id: newId,
        alias: "",
        ip: "",
        selected: false,
      },
    ]);
  };

  const removeConnection = (id) => {
    if (connections.length <= 1) {
      alert("You must have at least one connection.");
      return;
    }

    setConnections((prev) => prev.filter((conn) => conn.id !== id));

    // Clean up results for the removed connection
    setAllResults((prev) => {
      const newResults = { ...prev };
      const connectionToRemove = connections.find((conn) => conn.id === id);
      if (connectionToRemove && connectionToRemove.alias) {
        delete newResults[connectionToRemove.alias];
      }
      return newResults;
    });

    setResults((prev) => {
      const newResults = { ...prev };
      const connectionToRemove = connections.find((conn) => conn.id === id);
      if (connectionToRemove && connectionToRemove.alias) {
        delete newResults[connectionToRemove.alias];
      }
      return newResults;
    });

    // Adjust active tab if necessary
    setActiveTab((prev) => {
      if (prev >= connections.length - 1) {
        return Math.max(0, prev - 1);
      }
      return prev;
    });
  };

  const handleConnectionSelectionChange = (id, selected) => {
    // Update connection selection
    handleConnectionChange(id, "selected", selected);
  };

  const formatDuration = (milliseconds) => {
    if (milliseconds === 0) return "0s";

    const seconds = Math.floor(milliseconds / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);

    if (hours > 0) {
      return `${hours}h ${minutes % 60}m ${seconds % 60}s`;
    } else if (minutes > 0) {
      return `${minutes}m ${seconds % 60}s`;
    } else {
      return `${seconds}s`;
    }
  };

  // Request notification permission
  useEffect(() => {
    if ("Notification" in window && Notification.permission === "default") {
      Notification.requestPermission();
    }
  }, []);

  // Fetch email configuration on component mount
  useEffect(() => {
    fetchEmailConfig();
    fetchEmailAlerts();
  }, []);

  const monitoringScan = async () => {
    try {
      // Get the latest connections state to avoid stale closure issues
      setConnections((currentConnections) => {
        const selectedConnections = currentConnections.filter(
          (conn) => conn.selected,
        );

        // Debug logging
        console.log("All connections:", currentConnections);
        console.log("Selected connections:", selectedConnections);

        // If no connections are selected, don't make the request
        if (selectedConnections.length === 0) {
          console.log("No connections selected, skipping request");
          return currentConnections;
        }

        console.log(
          "Sending to backend:",
          JSON.stringify({ connections: selectedConnections }),
        );

        // Make the API request with selected connections
        fetch("http://localhost:5000/api/ping", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ connections: selectedConnections }),
        })
          .then((response) => response.json())
          .then((data) => {
            if (data.success && data.results) {
              // Add results one by one with small delays
              data.results.forEach((result, index) => {
                setTimeout(() => {
                  setAllResults((prevAllResults) => {
                    const newAllResults = { ...prevAllResults };

                    // Initialize array if it doesn't exist
                    if (!newAllResults[result.alias]) {
                      newAllResults[result.alias] = [];
                    }
                    // Check for duplicates before adding
                    const existingResults = newAllResults[result.alias];
                    const isDuplicate =
                      existingResults.length > 0 &&
                      existingResults[existingResults.length - 1].timestamp ===
                        result.timestamp &&
                      existingResults[existingResults.length - 1].ip ===
                        result.ip;

                    // Only add if it's not a duplicate
                    if (!isDuplicate) {
                      newAllResults[result.alias].push(result);
                    }

                    return newAllResults;
                  });

                  // Update current results for this specific connection
                  setResults((prevResults) => {
                    const newResults = { ...prevResults };
                    newResults[result.alias] = result;
                    return newResults;
                  });
                }, index * 200); // 200ms delay between each result
              });
            }
          })
          .catch((error) => {
            console.error("Error in monitoring scan:", error);
          });

        return currentConnections;
      });
    } catch (error) {
      console.error("Error in monitoring scan:", error);
    }
  };

  const startMonitoring = () => {
    if (isMonitoring) return;

    console.log("Starting monitoring...");
    setIsMonitoring(true);

    // Initial scan (this will handle stats updates)
    monitoringScan();

    // Set up interval for continuous monitoring with optimized scan
    intervalRef.current = setInterval(() => {
      monitoringScan();
    }, monitoringInterval * 1000);
  };

  const stopMonitoring = () => {
    console.log("Stopping monitoring...");
    setIsMonitoring(false);
    console.log("Monitoring state set:", { isMonitoring: false });

    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, []);

  const exportToPDF = () => {
    const currentConnection = connections[activeTab];
    if (!currentConnection || !currentConnection.alias) {
      alert("Please select a connection tab and run a scan first.");
      return;
    }

    const currentResults = allResults[currentConnection.alias];
    if (!currentResults || currentResults.length === 0) {
      alert(
        "No results to export for the current connection. Please run a scan first.",
      );
      return;
    }

    try {
      const pdf = new jsPDF();
      const pageWidth = pdf.internal.pageSize.getWidth();
      const margin = 20;
      let yPosition = 20;

      // Title
      pdf.setFontSize(20);
      pdf.text("Internet Connectivity Report", pageWidth / 2, yPosition, {
        align: "center",
      });
      yPosition += 20;

      // Connection name
      pdf.setFontSize(16);
      pdf.text(
        `${currentConnection.alias} - Test Results`,
        pageWidth / 2,
        yPosition,
        {
          align: "center",
        },
      );
      yPosition += 20;

      // Timestamp
      pdf.setFontSize(12);
      pdf.text(
        `Generated: ${new Date().toLocaleString()}`,
        pageWidth / 2,
        yPosition,
        { align: "center" },
      );
      yPosition += 20;

      // Add statistics for current connection
      const stats = connectionStats[currentConnection.alias];
      if (stats || isMonitoring) {
        pdf.setFontSize(14);
        pdf.text("Statistics Summary", margin, yPosition);
        yPosition += 15;

        pdf.setFontSize(11);
        pdf.text(
          `Total Tests: ${currentResults.length || 0}`,
          margin,
          yPosition,
        );
        yPosition += 8;

        // Use unified real-time function during monitoring, historical when not monitoring
        const stats = getRealTimeStatistics(currentConnection.alias);
        const connectedTime = isMonitoring
          ? stats.connected
          : formatDuration(
              connectionStats[currentConnection.alias]?.totalTimeConnected || 0,
            );
        const disconnectedTime = isMonitoring
          ? stats.disconnected
          : formatDuration(
              connectionStats[currentConnection.alias]?.totalTimeDisconnected ||
                0,
            );

        pdf.text(`Total Connected: ${connectedTime}`, margin, yPosition);
        yPosition += 8;
        pdf.text(`Total Disconnected: ${disconnectedTime}`, margin, yPosition);
        yPosition += 20;
      }

      // Test results section
      pdf.setFontSize(14);
      pdf.text("Test Results", margin, yPosition);
      yPosition += 15;

      pdf.setFontSize(10);
      currentResults.forEach((result, index) => {
        if (yPosition > 270) {
          pdf.addPage();
          yPosition = 20;
        }

        const status = result.alive ? "Connected" : "Failed";
        const time = result.time !== -1 ? `${result.time}ms` : "Timeout";
        const timestamp = new Date(result.timestamp).toLocaleString();

        pdf.text(
          `${index + 1}. ${timestamp} - ${status} (${time})`,
          margin,
          yPosition,
        );
        yPosition += 8;
      });

      // Save the PDF with connection-specific name
      pdf.save(
        `${currentConnection.alias}-report-${new Date().toISOString().slice(0, 10)}.pdf`,
      );
    } catch (error) {
      console.error("Error generating PDF:", error);
      alert("Error generating PDF. Please try again.");
    }
  };

  const clearHistory = async () => {
    if (
      window.confirm(
        "Are you sure you want to clear all history? This will remove all test results and statistics.",
      )
    ) {
      try {
        // Clear all statistics from backend
        const response = await fetch("http://localhost:5000/api/stats", {
          method: "DELETE",
        });

        if (response.ok) {
          // Clear frontend state
          setScanHistory([]);
          setResults({});
          setAllResults({});
          setConnectionStats({});
          console.log("History cleared successfully");
        } else {
          console.error("Failed to clear backend statistics");
          // Still clear frontend state even if backend fails
          setScanHistory([]);
          setResults({});
          setAllResults({});
          setConnectionStats({});
        }
      } catch (error) {
        console.error("Error clearing history:", error);
        // Still clear frontend state even if backend fails
        setScanHistory([]);
        setResults({});
        setAllResults({});
        setConnectionStats({});
      }
    }
  };

  const calculateTotalConnectedTime = (alias) => {
    const stats = connectionStats[alias];
    if (!stats) return "0s";
    return formatDuration(stats.totalTimeConnected || 0);
  };

  const calculateTotalDisconnectedTime = (alias) => {
    const stats = connectionStats[alias];
    if (!stats) return "0s";
    return formatDuration(stats.totalTimeDisconnected || 0);
  };

  // Real-time statistics calculation during monitoring - unified function
  const getRealTimeStatistics = (alias) => {
    const results = allResults[alias] || [];
    if (results.length === 0) return { connected: "0s", disconnected: "0s" };

    // Calculate connected time based on successful tests
    const successfulTests = results.filter((r) => r.alive);
    const failedTests = results.filter((r) => !r.alive);

    const connectedTime =
      successfulTests.length > 0
        ? formatDuration(successfulTests.length * (monitoringInterval * 1000))
        : "0s";

    const disconnectedTime =
      failedTests.length > 0
        ? formatDuration(failedTests.length * (monitoringInterval * 1000))
        : "0s";

    return { connected: connectedTime, disconnected: disconnectedTime };
  };

  // Wrapper functions for compatibility
  const calculateRealTimeConnectedTime = (alias) => {
    return getRealTimeStatistics(alias).connected;
  };

  const calculateRealTimeDisconnectedTime = (alias) => {
    return getRealTimeStatistics(alias).disconnected;
  };

  const handleExit = () => {
    if (window.confirm("Are you sure you want to exit?")) {
      window.close();
    }
  };

  // Email configuration functions
  const fetchEmailConfig = async () => {
    try {
      const response = await fetch("http://localhost:5000/api/email-config");
      const data = await response.json();
      if (data.success && data.config) {
        setEmailConfig(data.config);
        setEmailForm({
          ...data.config,
          enabled: data.config.enabled === 1,
        });
      }
    } catch (error) {
      console.error("Error fetching email config:", error);
    }
  };

  const fetchEmailAlerts = async () => {
    try {
      const response = await fetch(
        "http://localhost:5000/api/email-alerts?limit=20",
      );
      const data = await response.json();
      if (data.success) {
        setEmailAlerts(data.alerts);
      }
    } catch (error) {
      console.error("Error fetching email alerts:", error);
    }
  };

  const saveEmailConfig = async () => {
    try {
      const response = await fetch("http://localhost:5000/api/email-config", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(emailForm),
      });

      const data = await response.json();
      if (data.success) {
        alert("Email configuration saved successfully!");
        await fetchEmailConfig();
        setShowEmailSettings(false);
      } else {
        alert("Error: " + data.error);
      }
    } catch (error) {
      console.error("Error saving email config:", error);
      alert("Failed to save email configuration");
    }
  };

  const testEmailConfig = async () => {
    try {
      const response = await fetch("http://localhost:5000/api/test-email", {
        method: "POST",
      });

      const data = await response.json();
      if (data.success) {
        alert("Test email sent successfully!");
      } else {
        alert("Error: " + data.error);
      }
    } catch (error) {
      console.error("Error testing email:", error);
      alert("Failed to send test email");
    }
  };

  const handleEmailFormChange = (field, value) => {
    setEmailForm((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  const getTabResults = () => {
    const connection = connections[activeTab];
    if (!connection || !connection.alias) return null;
    return results[connection.alias] || null;
  };

  // Reset page and fetch stats when switching tabs (only if not monitoring)
  useEffect(() => {
    setCurrentPage(1);
    const connection = connections[activeTab];
    if (connection.alias && !isMonitoring) {
      fetchStats(connection.alias).then((stats) => {
        if (stats) {
          setConnectionStats((prev) => ({
            ...prev,
            [connection.alias]: stats,
          }));
        }
      });
    }
  }, [activeTab, isMonitoring]);

  const getPaginatedResults = () => {
    const connection = connections[activeTab];
    if (!connection || !connection.alias) return [];

    const allConnectionResults = allResults[connection.alias] || [];
    const startIndex = (currentPage - 1) * resultsPerPage;
    const endIndex = startIndex + resultsPerPage;

    // Return the slice of results for current page (newest first)
    return allConnectionResults.slice().reverse().slice(startIndex, endIndex);
  };

  const getTotalPages = () => {
    const connection = connections[activeTab];
    if (!connection || !connection.alias) return 1;

    const totalResults = allResults[connection.alias]?.length || 0;
    return Math.ceil(totalResults / resultsPerPage) || 1;
  };

  const getVisiblePages = () => {
    const totalPages = getTotalPages();
    const current = currentPage;
    const maxVisiblePages = 5; // Reduced to 5 for extreme cases

    if (totalPages <= maxVisiblePages) {
      // If total pages is small, show all pages
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }

    const pages = [];
    const delta = Math.floor(maxVisiblePages / 2) - 1; // Pages on each side

    // Always show first page
    pages.push(1);

    // Add ellipsis after first page if needed
    if (current > delta + 2) {
      pages.push("...");
    }

    // Show pages around current page
    const start = Math.max(2, current - delta);
    const end = Math.min(totalPages - 1, current + delta);

    for (let i = start; i <= end; i++) {
      pages.push(i);
    }

    // Add ellipsis before last page if needed
    if (current < totalPages - delta - 1) {
      pages.push("...");
    }

    // Always show last page (if different from first)
    if (totalPages > 1) {
      pages.push(totalPages);
    }

    return pages;
  };

  const handlePageChange = (page) => {
    setCurrentPage(page);
  };

  const handleNextPage = () => {
    const totalPages = getTotalPages();
    if (currentPage < totalPages) {
      setCurrentPage(currentPage + 1);
    }
  };

  const handlePrevPage = () => {
    if (currentPage > 1) {
      setCurrentPage(currentPage - 1);
    }
  };

  const handleResultsPerPageChange = (value) => {
    // Convert to number and validate
    const numValue = parseInt(value);

    // Set reasonable limits: minimum 1, maximum 200
    if (isNaN(numValue) || numValue < 1) {
      setResultsPerPage(1);
    } else if (numValue > 200) {
      setResultsPerPage(200);
    } else {
      setResultsPerPage(numValue);
    }

    // Reset to first page when changing results per page
    setCurrentPage(1);
  };

  const currentResult = getTabResults();

  return (
    <div className="app-container">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>
      {/* Header */}
      <div className="header">
        <h1>Internet Connectivity Checker</h1>
        <p>Test and monitor your network connections</p>
      </div>

      {/* Top Section - Connection Inputs */}
      <div className="connections-section">
        <h2 className="section-title">Network Connections</h2>
        {connections.map((connection) => (
          <div key={connection.id} className="connection-item">
            <input
              type="checkbox"
              className="connection-checkbox"
              checked={connection.selected}
              onChange={(e) =>
                handleConnectionSelectionChange(connection.id, e.target.checked)
              }
            />
            <input
              type="text"
              className="connection-input"
              placeholder="Enter connection name (e.g., PTCL, Mobile, Office)"
              value={connection.alias}
              onChange={(e) =>
                handleConnectionChange(connection.id, "alias", e.target.value)
              }
            />
            <input
              type="text"
              className="connection-input"
              placeholder="IP Address (e.g., 8.8.8.8)"
              value={connection.ip}
              onChange={(e) =>
                handleConnectionChange(connection.id, "ip", e.target.value)
              }
            />
            <button
              className="btn btn-remove-connection"
              onClick={() => removeConnection(connection.id)}
              disabled={connections.length <= 1}
              title="Remove connection"
            >
              ×
            </button>
          </div>
        ))}
        <div className="add-connection-container">
          <button className="btn btn-add-connection" onClick={addConnection}>
            + Add Connection
          </button>
        </div>
      </div>

      {/* Middle Section - Buttons */}
      <div className="buttons-section">
        <button
          className={`btn ${isMonitoring ? "btn-stop" : "btn-monitor"}`}
          onClick={isMonitoring ? stopMonitoring : startMonitoring}
        >
          {isMonitoring ? "Stop Monitoring" : "Start Monitoring"}
        </button>
        <button
          className="btn btn-export"
          onClick={exportToPDF}
          disabled={Object.keys(results).length === 0}
        >
          Export PDF
        </button>
        <button
          className="btn btn-clear"
          onClick={clearHistory}
          disabled={Object.keys(results).length === 0}
        >
          Clear History
        </button>
        <button className="btn btn-exit" onClick={handleExit}>
          Exit
        </button>
      </div>

      {/* Monitoring Controls */}
      <div className="monitoring-section">
        <div className="monitoring-controls">
          <h3>Continuous Monitoring</h3>
          <div className="monitoring-settings">
            <div className="interval-setting">
              <label htmlFor="interval">Interval (seconds):</label>
              <select
                id="interval"
                value={monitoringInterval}
                onChange={(e) =>
                  setMonitoringInterval(parseInt(e.target.value))
                }
                disabled={isMonitoring}
              >
                <option value={2}>2 seconds</option>
                <option value={5}>5 seconds</option>
                <option value={10}>10 seconds</option>
                <option value={30}>30 seconds</option>
                <option value={60}>1 minute</option>
              </select>
            </div>
            <div className="results-per-page-setting">
              <label htmlFor="results-per-page-input">Results per page:</label>
              <input
                id="results-per-page-input"
                type="number"
                min="1"
                max="200"
                value={resultsPerPage}
                onChange={(e) => handleResultsPerPageChange(e.target.value)}
                className="results-per-page-number-input"
                placeholder="30"
              />
            </div>
            <div className="monitoring-status">
              <span
                className={`status-indicator ${isMonitoring ? "active" : "inactive"}`}
              ></span>
              <span>
                {isMonitoring
                  ? `Monitoring every ${monitoringInterval}s`
                  : "Monitoring stopped"}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Email Alert Settings Section */}
      <div className="email-settings-section">
        <div className="email-settings-header">
          <h3>📧 Email Alert Settings</h3>
          <div className="email-status-indicator">
            <span
              className={`status-dot ${emailConfig?.enabled ? "enabled" : "disabled"}`}
            ></span>
            <span>
              {emailConfig?.enabled
                ? "Email Alerts Enabled"
                : "Email Alerts Disabled"}
            </span>
          </div>
        </div>

        <div className="email-settings-controls">
          <button
            className="btn btn-email-settings"
            onClick={() => setShowEmailSettings(!showEmailSettings)}
          >
            {showEmailSettings ? "Hide Settings" : "Configure Email Alerts"}
          </button>

          {emailConfig?.enabled && (
            <button className="btn btn-test-email" onClick={testEmailConfig}>
              Send Test Email
            </button>
          )}
        </div>

        {showEmailSettings && (
          <div className="email-settings-form">
            <div className="form-row">
              <div className="form-group">
                <label htmlFor="smtp-host">SMTP Host:</label>
                <input
                  id="smtp-host"
                  type="text"
                  value={emailForm.smtp_host}
                  onChange={(e) =>
                    handleEmailFormChange("smtp_host", e.target.value)
                  }
                  placeholder="smtp.gmail.com"
                  className="form-input"
                />
              </div>
              <div className="form-group">
                <label htmlFor="smtp-port">SMTP Port:</label>
                <select
                  id="smtp-port"
                  value={emailForm.smtp_port}
                  onChange={(e) =>
                    handleEmailFormChange("smtp_port", e.target.value)
                  }
                  className="form-select"
                >
                  <option value="587">587 (TLS)</option>
                  <option value="465">465 (SSL)</option>
                  <option value="25">25 (None)</option>
                </select>
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label htmlFor="smtp-user">SMTP Username:</label>
                <input
                  id="smtp-user"
                  type="email"
                  value={emailForm.smtp_user}
                  onChange={(e) =>
                    handleEmailFormChange("smtp_user", e.target.value)
                  }
                  placeholder="your-email@gmail.com"
                  className="form-input"
                />
              </div>
              <div className="form-group">
                <label htmlFor="smtp-password">SMTP Password:</label>
                <input
                  id="smtp-password"
                  type="password"
                  value={emailForm.smtp_password}
                  onChange={(e) =>
                    handleEmailFormChange("smtp_password", e.target.value)
                  }
                  placeholder="Your app password"
                  className="form-input"
                />
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label htmlFor="from-email">From Email:</label>
                <input
                  id="from-email"
                  type="email"
                  value={emailForm.from_email}
                  onChange={(e) =>
                    handleEmailFormChange("from_email", e.target.value)
                  }
                  placeholder="sender@example.com"
                  className="form-input"
                />
              </div>
              <div className="form-group">
                <label htmlFor="to-email">To Email:</label>
                <input
                  id="to-email"
                  type="email"
                  value={emailForm.to_email}
                  onChange={(e) =>
                    handleEmailFormChange("to_email", e.target.value)
                  }
                  placeholder="recipient@example.com"
                  className="form-input"
                />
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label htmlFor="custom-message">Custom Message:</label>
                <textarea
                  id="custom-message"
                  value={emailForm.custom_message}
                  onChange={(e) =>
                    handleEmailFormChange("custom_message", e.target.value)
                  }
                  placeholder="Write the message you want to include in the disconnection email..."
                  className="form-textarea"
                  rows="4"
                />
              </div>
            </div>

            <div className="form-row">
              <div className="form-group checkbox-group">
                <label>
                  <input
                    type="checkbox"
                    checked={emailForm.enabled}
                    onChange={(e) =>
                      handleEmailFormChange("enabled", e.target.checked)
                    }
                  />
                  Enable email alerts (triggers after 5 minutes of
                  disconnection)
                </label>
              </div>
            </div>

            <div className="form-actions">
              <button className="btn btn-save-email" onClick={saveEmailConfig}>
                Save Configuration
              </button>
              <button
                className="btn btn-cancel-email"
                onClick={() => setShowEmailSettings(false)}
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {/* Recent Email Alerts */}
        {emailAlerts.length > 0 && (
          <div className="email-alerts-history">
            <h4>Recent Email Alerts</h4>
            <div className="alerts-list">
              {emailAlerts.slice(0, 5).map((alert, index) => (
                <div key={index} className={`alert-item ${alert.alert_type}`}>
                  <span className="alert-type">
                    {alert.alert_type === "disconnection"
                      ? "🔴 Disconnected"
                      : "🟢 Reconnected"}
                  </span>
                  <span className="alert-alias">{alert.alias}</span>
                  <span className="alert-time">
                    {new Date(alert.alert_time).toLocaleString()}
                  </span>
                  <span
                    className={`alert-sent ${alert.email_sent ? "sent" : "pending"}`}
                  >
                    {alert.email_sent ? "✓ Email Sent" : "⏳ Pending"}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Bottom Section - Results */}
      <div id="main-content" className="results-section">
        <h2 className="section-title">Test Results</h2>

        <div className="tabs">
          {connections.map((connection, index) => (
            <button
              key={connection.id}
              className={`tab ${activeTab === index ? "active" : ""}`}
              onClick={() => setActiveTab(index)}
              disabled={!connection.alias}
            >
              {connection.alias || `Connection ${index + 1}`}
            </button>
          ))}
        </div>

        <div className="results-panel">
          {/* Historical Statistics - Show during monitoring */}
          {isMonitoring && currentResult && (
            <div className="connection-stats">
              <div className="stat-item">
                <span className="stat-label">Total Connected:</span>
                <span className="stat-value connected">
                  {calculateRealTimeConnectedTime(currentResult.alias)}
                </span>
              </div>
              <div className="stat-item">
                <span className="stat-label">Total Disconnected:</span>
                <span className="stat-value disconnected">
                  {calculateRealTimeDisconnectedTime(currentResult.alias)}
                </span>
              </div>
            </div>
          )}

          {currentResult ? (
            <div className="connection-results-list">
              <div className="result-header">
                <h3>{currentResult.alias} - All Test Results</h3>
                <div className="result-header-actions">
                  <span className="result-count">
                    Total Tests: {allResults[currentResult.alias]?.length || 0}
                  </span>
                </div>
              </div>

              <div className="result-list">
                {getPaginatedResults().map((result, index) => {
                  const actualIndex =
                    (currentPage - 1) * resultsPerPage + index + 1;
                  return (
                    <div
                      key={index}
                      className={`result-list-item ${result.alive ? "success" : "failure"}`}
                    >
                      <div className="result-number">{actualIndex}</div>
                      <div className="result-content">
                        <div className="result-info-header">
                          <span className="result-alias">{result.alias}</span>
                          <span
                            className={`result-status ${result.alive ? "status-success" : "status-failure"}`}
                          >
                            {result.alive ? "Connected" : "Failed"}
                          </span>
                        </div>
                        <div className="result-details">
                          <span className="result-ip">IP: {result.ip}</span>
                          <span className="result-time">
                            {result.alive ? `${result.time}ms` : "Timeout"}
                          </span>
                          <span className="result-timestamp">
                            {new Date(result.timestamp).toLocaleString()}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Pagination Controls */}
              {getTotalPages() > 1 && (
                <div className="pagination-wrapper">
                  <div className="pagination-controls">
                    <button
                      className="btn btn-pagination"
                      onClick={handlePrevPage}
                      disabled={currentPage === 1}
                    >
                      Previous
                    </button>

                    <div className="page-numbers">
                      {getVisiblePages().map((page, index) => (
                        <span key={index}>
                          {page === "..." ? (
                            <span className="pagination-ellipsis">...</span>
                          ) : (
                            <button
                              className={`btn btn-page-number ${currentPage === page ? "active" : ""}`}
                              onClick={() => handlePageChange(page)}
                            >
                              {page}
                            </button>
                          )}
                        </span>
                      ))}
                    </div>

                    <button
                      className="btn btn-pagination"
                      onClick={handleNextPage}
                      disabled={currentPage === getTotalPages()}
                    >
                      Next
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="no-results">
              No results available. Click "Scan" to test connections.
            </div>
          )}
        </div>
      </div>

      {/* Footer Bottom */}
      <div className="footer-bottom">
        <p>
          Internet Connectivity Checker v1.0 | Real-time network testing tool
        </p>
      </div>
    </div>
  );
}

export default App;
