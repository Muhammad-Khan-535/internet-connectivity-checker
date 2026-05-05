# Internet Connectivity Checker

A full-stack web application for testing, monitoring, and analyzing network connectivity across multiple connections simultaneously. Built with a React frontend and Node.js backend, it provides real-time ping testing, historical data tracking, and comprehensive uptime/downtime statistics.

---

## Table of Contents

- [Purpose](#purpose)
- [How It Works](#how-it-works)
  - [Ping Mechanism](#ping-mechanism)
  - [Data Flow](#data-flow)
  - [Data Display & Calculation](#data-display--calculation)
- [Architecture](#architecture)
- [Features](#features)
- [Benefits](#benefits)
- [Real-World Use Cases](#real-world-use-cases)
- [Installation](#installation)
- [Usage](#usage)
- [API Endpoints](#api-endpoints)
- [Project Structure](#project-structure)
- [Future Enhancements](#future-enhancements)
- [License](#license)

---

## Purpose

The Internet Connectivity Checker is designed to help users monitor the health and availability of multiple network connections in real-time. Whether you are a network administrator managing multiple ISP links, an IT professional troubleshooting connectivity issues, or a home user tracking internet stability, this tool provides an intuitive interface to:

- Test connectivity to multiple IP addresses or hostnames simultaneously
- Monitor connections continuously with configurable intervals
- Track historical uptime/downtime statistics
- Export detailed reports for documentation or analysis

---

## How It Works

### Ping Mechanism

The application performs network connectivity tests using the **ICMP ping protocol** through the [`ping`](https://www.npmjs.com/package/ping) npm package (v0.4.4). Here is the step-by-step process:

1. **Frontend Request**: The user selects connections (up to 3) and clicks "Scan" or starts "Monitoring". The frontend sends a `POST` request to `/api/ping` with an array of connection objects containing:
   - `alias`: Human-readable name (e.g., "PTCL", "Mobile", "Office")
   - `ip`: Target IP address or hostname (e.g., `8.8.8.8`, `1.1.1.1`)
   - `selected`: Boolean indicating whether to test this connection

2. **Backend Processing**: The Express server receives the request and iterates over each selected connection. For each connection, it calls the `pingConnection()` function which:
   - Uses the `ping` library to spawn the system's native `ping` executable via `child_process`
   - Builds OS-specific command arguments (e.g., `-n 1` on Windows, `-c 1` on Linux/macOS)
   - Executes the ping command and captures stdout/stderr output
   - Parses the output to determine if the host is alive and extracts the response time

3. **Result Parsing**: The `ping` library parses the raw ping output and returns a structured result:

   ```javascript
   {
     alive: true,        // Whether the host responded
     time: 15.2,         // Response time in milliseconds
     output: "...",      // Raw command output
     timestamp: "..."    // ISO 8601 timestamp
   }
   ```

4. **Data Persistence**: Each test result is saved to an **SQLite database** (`connectivity.db`) in the `test_results` table. Connection statistics (total uptime, downtime, success rate) are updated in the `connection_stats` table.

5. **Response**: The backend returns all results to the frontend, which updates the UI in real-time.

### Data Flow

```
┌─────────────┐      POST /api/ping       ┌──────────────┐
│   React     │ ────────────────────────> │   Express    │
│  Frontend   │                           │   Backend    │
│             │ <──────────────────────── │              │
└─────────────┘      JSON Results         └──────┬───────┘
                                                  │
                                                  ▼
                                           ┌──────────────┐
                                           │  ping npm    │
                                           │   package    │
                                           └──────┬───────┘
                                                  │
                                                  ▼
                                           ┌──────────────┐
                                           │ child_process│
                                           │  (system     │
                                           │   ping cmd)  │
                                           └──────┬───────┘
                                                  │
                                                  ▼
                                           ┌──────────────┐
                                           │   SQLite     │
                                           │  Database    │
                                           └──────────────┘
```

### Data Display & Calculation

The application calculates and displays several key metrics:

#### Real-Time Results

- **Status**: "Connected" (green) or "Failed" (red) based on `alive` boolean
- **Response Time**: Displayed in milliseconds (e.g., `15.2ms`) or "Timeout" if failed
- **Timestamp**: Localized date/time string for each test entry

#### Uptime/Downtime Statistics

For each connection, the application tracks cumulative time spent in connected vs disconnected states:

- **Total Connected Time**: Sum of all time periods where the connection status was `alive = true`
- **Total Disconnected Time**: Sum of all time periods where the connection status was `alive = false`
- **Calculation Method**: When a new result arrives, the time difference from the previous result's timestamp is calculated. This duration is added to either "connected" or "disconnected" based on the previous status.

#### Success Rate

```
Success Rate = (successfulTests / totalTests) × 100%
```

- Updated after every test
- Displayed as a percentage (e.g., `85%`)

#### Session Statistics

- **Total Scans**: Number of scan operations performed in the current session
- **Connections Tested**: Number of unique connections with results
- **Overall Success Rate**: Percentage of all connections that are currently alive

#### Historical Data

- All test results are stored per connection and displayed in a numbered list
- Results are color-coded: green for success, red for failure
- Each entry shows: test number, alias, status, IP, response time, and timestamp

---

## Architecture

| Layer        | Technology         | Purpose                                             |
| ------------ | ------------------ | --------------------------------------------------- |
| **Frontend** | React 18           | User interface, state management, real-time updates |
| **Backend**  | Node.js + Express  | API server, request handling, business logic        |
| **Database** | SQLite 3           | Persistent storage of test results and statistics   |
| **Network**  | `ping` npm package | System-level ICMP ping execution                    |
| **Export**   | jsPDF              | PDF report generation                               |
| **Styling**  | Custom CSS         | Responsive, modern UI with animations               |

---

## Features

- **Multiple Network Testing**: Test up to 3 network connections simultaneously
- **Real-time Ping Results**: Get instant feedback on connection status and response times
- **Continuous Monitoring**: Auto-scan at configurable intervals (2s, 5s, 10s, 30s, 60s)
- **Tabbed Interface**: Organized results display with separate tabs for each connection
- **Uptime/Downtime Tracking**: Cumulative statistics showing how long each connection has been up or down
- **Historical Data**: View complete test history for each connection
- **PDF Export**: Generate and download detailed connectivity reports
- **Modern UI**: Clean, responsive design with smooth animations and mobile support
- **Easy Configuration**: Simple alias and IP address input for each connection

---

## Benefits

1. **Proactive Monitoring**: Identify network issues before they impact productivity by continuously monitoring critical connections.

2. **Multi-Connection Comparison**: Test multiple ISPs or network paths simultaneously to determine the best performing route.

3. **Historical Analysis**: SQLite database persistence allows you to review past performance and identify patterns or recurring issues.

4. **Documentation**: PDF export feature enables easy reporting for SLA compliance, troubleshooting tickets, or management reviews.

5. **Cost-Effective**: Open-source solution with no licensing fees; runs on any machine with Node.js.

6. **Lightweight**: Minimal resource usage; uses system ping commands rather than heavy network libraries.

7. **Cross-Platform**: Works on Windows, macOS, and Linux thanks to the OS-aware ping library.

---

## Real-World Use Cases

### 1. Network Administration

IT administrators can monitor multiple WAN links or ISP connections to ensure business continuity. If the primary connection fails, the monitoring data helps confirm failover to secondary links.

### 2. ISP Performance Monitoring

Home or business users can track the reliability and latency of their internet service provider over time, providing concrete data when reporting issues to the ISP.

### 3. Remote Work Connectivity

Remote workers can monitor their VPN connections, home internet, and office servers simultaneously to quickly identify the source of connectivity problems.

### 4. Data Center Operations

Monitor critical infrastructure such as DNS servers (8.8.8.8, 1.1.1.1), gateway routers, and internal services to ensure 24/7 availability.

### 5. Educational Environments

Network engineering students can use the tool to learn about ICMP, latency, and network monitoring concepts with a practical, visual interface.

---

## Installation

### Prerequisites

- Node.js (v14 or higher)
- npm or yarn

### Setup Instructions

1. **Clone or download the repository**

2. **Install dependencies for all components:**

   ```bash
   npm run install-all
   ```

3. **Or install manually:**

   ```bash
   # Install root dependencies
   npm install

   # Install backend dependencies
   cd backend
   npm install

   # Install frontend dependencies
   cd ../frontend
   npm install
   ```

4. **Initialize the database (optional - first run will auto-create):**
   ```bash
   cd backend
   npm run init-db
   ```

---

## Usage

### Development Mode

1. **Start both frontend and backend:**

   ```bash
   npm run dev
   ```

   This will start:
   - Backend server on http://localhost:5000
   - Frontend on http://localhost:3000

2. **Or start individually:**

   ```bash
   # Start backend only
   npm run server

   # Start frontend only
   npm run client
   ```

### Using the Application

1. **Configure Connections:**
   - Enter aliases (e.g., PTCL, Mobile, Office)
   - Enter IP addresses for each connection (e.g., `8.8.8.8`, `1.1.1.1`)
   - Select connections to test using checkboxes

2. **Run Tests:**
   - Click **"Scan"** to test all selected connections once
   - Click **"Start Monitoring"** to continuously test at your chosen interval
   - View results in the tabbed panel below

3. **View Results:**
   - Switch between tabs to see results for each connection
   - See connection status (Connected/Failed), response times, and timestamps
   - Review uptime/downtime statistics and success rates

4. **Export Data:**
   - Click **"Export PDF"** to generate a comprehensive report of all test results and statistics

---

## API Endpoints

### POST /api/ping

Tests connectivity to specified IP addresses.

**Request Body:**

```json
{
  "connections": [
    {
      "alias": "WiFi",
      "ip": "8.8.8.8",
      "selected": true
    }
  ]
}
```

**Response:**

```json
{
  "success": true,
  "results": [
    {
      "alias": "WiFi",
      "ip": "8.8.8.8",
      "alive": true,
      "time": 15.2,
      "timestamp": "2023-04-23T10:30:00.000Z"
    }
  ]
}
```

### GET /api/history/:alias

Retrieves historical test results for a specific connection.

**Parameters:**

- `alias` (path): Connection alias
- `limit` (query, optional): Maximum number of results (default: 100)

**Response:**

```json
{
  "success": true,
  "results": [
    {
      "id": 1,
      "alias": "WiFi",
      "ip": "8.8.8.8",
      "alive": true,
      "time": 15,
      "timestamp": "2023-04-23T10:30:00.000Z"
    }
  ]
}
```

### GET /api/stats/:alias

Retrieves aggregated statistics for a specific connection.

**Response:**

```json
{
  "success": true,
  "stats": {
    "alias": "WiFi",
    "total_time_connected": 3600000,
    "total_time_disconnected": 120000,
    "total_tests": 100,
    "successful_tests": 95,
    "last_status": 1,
    "last_status_time": "2023-04-23T10:30:00.000Z"
  }
}
```

### GET /api/health

Health check endpoint to verify server status.

**Response:**

```json
{
  "status": "OK",
  "timestamp": "2023-04-23T10:30:00.000Z"
}
```

---

## Project Structure

```
internet-connectivity-checker/
├── backend/
│   ├── connectivity.db          # SQLite database
│   ├── init-db.js               # Database initialization script
│   ├── package.json             # Backend dependencies
│   └── server.js                # Express server & API logic
├── frontend/
│   ├── public/
│   │   └── index.html           # HTML template
│   ├── src/
│   │   ├── App.css              # Component styles
│   │   ├── App.jsx              # Main React component
│   │   ├── index.css            # Global styles
│   │   └── index.js             # Entry point
│   └── package.json             # Frontend dependencies
├── package.json                 # Root package with scripts
└── README.md                    # This file
```

---

## Future Enhancements

The following enhancements could further improve the application:

1. **Email Alerts**: Integrate the existing `nodemailer` dependency to send email notifications when a connection fails or recovers.

2. **Excel/CSV Export**: Leverage the existing `xlsx` dependency to export data in spreadsheet formats for further analysis.

3. **Real-Time WebSocket Updates**: Replace HTTP polling with WebSocket connections for instant push notifications of status changes.

4. **Latency Charts**: Add interactive charts (e.g., Chart.js or Recharts) to visualize latency trends over time.

5. **Unlimited Connections**: Remove the 3-connection limit to support larger network monitoring scenarios.

6. **HTTP Health Checks**: Beyond ICMP ping, support HTTP/HTTPS endpoint monitoring for web services.

7. **SNMP Monitoring**: Integrate SNMP for monitoring router/switch metrics alongside basic ping.

8. **Docker Support**: Provide a Dockerfile and docker-compose configuration for easy deployment.

9. **Authentication**: Add user accounts to support multi-tenant monitoring dashboards.

10. **Scheduled Reports**: Automated daily/weekly email reports with connectivity summaries.

---

## License

MIT License
"# internet-connectivity-checker" 
