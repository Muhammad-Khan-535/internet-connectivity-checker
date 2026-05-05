# 🚀 Internet Connectivity Checker - Deployment Guide

## 📋 Table of Contents

1. [Quick Deployment Options](#quick-deployment-options)
2. [Docker Deployment](#docker-deployment)
3. [VPS Deployment](#vps-deployment)
4. [Cloud Platform Deployment](#cloud-platform-deployment)
5. [Static Deployment (Frontend Only)](#static-deployment-frontend-only)
6. [Production Configuration](#production-configuration)

---

## 🎯 Quick Deployment Options

### Option 1: Docker (Recommended)
- **Best for**: Production, easy scaling, consistent environment
- **Time**: 5-10 minutes
- **Cost**: $5-20/month

### Option 2: VPS (DigitalOcean, Linode)
- **Best for**: Full control, custom configurations
- **Time**: 15-30 minutes
- **Cost**: $5-10/month

### Option 3: Cloud Platform (Heroku, Railway, Render)
- **Best for**: Beginners, managed services
- **Time**: 10-15 minutes
- **Cost**: Free tier available, then $7-25/month

---

## 🐳 Docker Deployment

### Prerequisites
- Docker installed on your system
- Docker Hub account (optional)

### Step 1: Create Dockerfile

```dockerfile
# Use Node.js 18 LTS
FROM node:18-alpine

# Set working directory
WORKDIR /app

# Copy package files
COPY package*.json ./

# Install dependencies
RUN npm ci --only=production

# Copy application files
COPY . .

# Create non-root user
RUN addgroup -g 1001 -S nodejs
RUN adduser -S nodejs -u 1001

# Change ownership
RUN chown -R nodejs:nodejs /app
USER nodejs

# Expose port
EXPOSE 5000

# Health check
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD curl -f http://localhost:5000/api/health || exit 1

# Start application
CMD ["node", "app.js"]
```

### Step 2: Create docker-compose.yml

```yaml
version: '3.8'

services:
  app:
    build: .
    ports:
      - "5000:5000"
    environment:
      - NODE_ENV=production
      - PORT=5000
    volumes:
      - ./backend:/app/backend
    restart: unless-stopped
    healthcheck:
      test: ["CMD", "curl", "-f", "http://localhost:5000/api/health"]
      interval: 30s
      timeout: 10s
      retries: 3
      start_period: 40s

  nginx:
    image: nginx:alpine
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./nginx.conf:/etc/nginx/nginx.conf
      - ./ssl:/etc/nginx/ssl
    depends_on:
      - app
    restart: unless-stopped
```

### Step 3: Deploy

```bash
# Build and run
docker-compose up -d

# Check status
docker-compose ps

# View logs
docker-compose logs -f
```

---

## 🖥️ VPS Deployment

### Prerequisites
- VPS with Ubuntu 20.04+ or CentOS 8+
- Node.js 18+ installed
- Domain name (optional)

### Step 1: Server Setup

```bash
# Update system
sudo apt update && sudo apt upgrade -y

# Install Node.js
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt-get install -y nodejs

# Install PM2 (Process Manager)
sudo npm install -g pm2

# Install Nginx
sudo apt install nginx -y

# Install SSL (Let's Encrypt)
sudo apt install certbot python3-certbot-nginx -y
```

### Step 2: Application Setup

```bash
# Clone or upload your project
git clone <your-repo-url>
cd internet-connectivity-checker

# Install dependencies
npm ci --production

# Build frontend (if needed)
cd frontend
npm ci
npm run build
cd ..

# Set permissions
chmod +x app.js
```

### Step 3: PM2 Configuration

Create `ecosystem.config.js`:

```javascript
module.exports = {
  apps: [{
    name: 'internet-connectivity-checker',
    script: './app.js',
    instances: 'max',
    exec_mode: 'cluster',
    env: {
      NODE_ENV: 'production',
      PORT: 5000
    },
    error_file: './logs/err.log',
    out_file: './logs/out.log',
    log_file: './logs/combined.log',
    time: true
  }]
};
```

### Step 4: Nginx Configuration

Create `/etc/nginx/sites-available/internet-connectivity-checker`:

```nginx
server {
    listen 80;
    server_name your-domain.com;

    location / {
        proxy_pass http://localhost:5000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }
}
```

### Step 5: Start Services

```bash
# Start app with PM2
pm2 start ecosystem.config.js

# Enable PM2 startup
pm2 startup
pm2 save

# Enable Nginx site
sudo ln -s /etc/nginx/sites-available/internet-connectivity-checker /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl restart nginx

# Setup SSL
sudo certbot --nginx -d your-domain.com
```

---

## ☁️ Cloud Platform Deployment

### Heroku Deployment

#### Prerequisites
- Heroku CLI installed
- Heroku account

#### Steps

```bash
# Login to Heroku
heroku login

# Create app
heroku create your-app-name

# Set buildpack
heroku buildpacks:set heroku/nodejs

# Deploy
git push heroku main

# Open app
heroku open
```

#### Procfile
```
web: node app.js
```

### Railway Deployment

#### Steps
1. Connect your GitHub repository to Railway
2. Railway will automatically detect Node.js
3. Set environment variables:
   - `NODE_ENV=production`
   - `PORT=5000`
4. Deploy automatically

### Render Deployment

#### Steps
1. Create new Web Service on Render
2. Connect GitHub repository
3. Set Build Command: `npm ci`
4. Set Start Command: `node app.js`
5. Deploy

---

## 📁 Static Deployment (Frontend Only)

### GitHub Pages

#### Prerequisites
- GitHub repository

#### Steps

1. Update `package.json` in frontend:
```json
{
  "homepage": "https://yourusername.github.io/internet-connectivity-checker",
  "scripts": {
    "predeploy": "npm run build",
    "deploy": "gh-pages -d build"
  }
}
```

2. Install and deploy:
```bash
npm install --save-dev gh-pages
npm run deploy
```

### Netlify

#### Steps
1. Drag and drop the `frontend/build` folder to Netlify
2. Or connect GitHub repository
3. Deploy automatically

---

## ⚙️ Production Configuration

### Environment Variables

Create `.env` file:

```env
NODE_ENV=production
PORT=5000
DB_PATH=./backend/connectivity.db
LOG_LEVEL=info
```

### Security Headers

Add to `app.js`:

```javascript
const helmet = require('helmet');
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", "data:", "https:"],
    },
  },
}));
```

### Rate Limiting

```javascript
const rateLimit = require('express-rate-limit');

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // limit each IP to 100 requests per windowMs
  message: 'Too many requests from this IP'
});

app.use('/api/', limiter);
```

### Logging

Install and configure Winston:

```bash
npm install winston
```

```javascript
const winston = require('winston');

const logger = winston.createLogger({
  level: 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.errors({ stack: true }),
    winston.format.json()
  ),
  transports: [
    new winston.transports.File({ filename: 'logs/error.log', level: 'error' }),
    new winston.transports.File({ filename: 'logs/combined.log' }),
    new winston.transports.Console({
      format: winston.format.simple()
    })
  ]
});
```

---

## 📊 Monitoring & Maintenance

### PM2 Monitoring

```bash
# Monitor processes
pm2 monit

# View logs
pm2 logs

# Restart app
pm2 restart internet-connectivity-checker

# Update app
pm2 pull origin main
pm2 restart
```

### Health Checks

Add health check endpoint:

```javascript
app.get('/api/health', (req, res) => {
  res.json({
    status: 'OK',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    memory: process.memoryUsage(),
    version: require('./package.json').version
  });
});
```

### Backup Database

```bash
# Create backup script
#!/bin/bash
DATE=$(date +%Y%m%d_%H%M%S)
cp backend/connectivity.db backups/connectivity_$DATE.db

# Keep only last 7 days
find backups/ -name "connectivity_*.db" -mtime +7 -delete
```

---

## 🔧 Troubleshooting

### Common Issues

1. **Port already in use**
   ```bash
   sudo lsof -i :5000
   sudo kill -9 <PID>
   ```

2. **Database permissions**
   ```bash
   chmod 664 backend/connectivity.db
   chown www-data:www-data backend/connectivity.db
   ```

3. **Node.js version mismatch**
   ```bash
   nvm install 18
   nvm use 18
   ```

4. **Memory issues**
   ```bash
   # Increase Node.js memory limit
   node --max-old-space-size=4096 app.js
   ```

---

## 📈 Scaling Options

### Horizontal Scaling

- Use load balancer (Nginx, HAProxy)
- Multiple app instances
- Shared database (PostgreSQL, MySQL)

### Vertical Scaling

- Increase server RAM/CPU
- Optimize database queries
- Use Redis for caching

---

## 🎯 Recommended Deployment Stack

### For Production:
- **Server**: DigitalOcean $10/month (2GB RAM, 2 CPU)
- **Web Server**: Nginx
- **Process Manager**: PM2
- **Database**: SQLite (current) or PostgreSQL for scaling
- **SSL**: Let's Encrypt
- **Monitoring**: PM2 Monit + Uptime Robot

### For Development:
- **Platform**: Railway or Render (free tier)
- **Database**: SQLite
- **SSL**: Platform provided

---

## 🚀 Quick Start Deployment

### Docker (Fastest)

```bash
# Clone project
git clone <your-repo-url>
cd internet-connectivity-checker

# Run with Docker
docker-compose up -d

# Access at http://localhost:5000
```

### Manual (Simple)

```bash
# Clone and install
git clone <your-repo-url>
cd internet-connectivity-checker
npm ci

# Run in production
NODE_ENV=production node app.js
```

---

## 📞 Support

For deployment issues:
1. Check logs: `pm2 logs` or `docker-compose logs`
2. Verify environment variables
3. Test health endpoint: `curl http://localhost:5000/api/health`
4. Check database permissions

---

**Happy Deploying! 🎉**
