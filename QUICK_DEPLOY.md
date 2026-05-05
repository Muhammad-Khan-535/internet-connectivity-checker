# 🚀 Quick Deployment Guide

## 🎯 Fastest Deployment Options

### 1. Docker (⭐ Recommended - 5 minutes)

```bash
# Clone your project
git clone <your-repo-url>
cd internet-connectivity-checker

# Deploy with Docker
docker-compose up -d

# Check status
docker-compose ps

# Access your app
open http://localhost:5000
```

### 2. Railway (⭐ Easiest - 3 minutes)

1. Go to [railway.app](https://railway.app)
2. Connect your GitHub repository
3. Railway auto-detects Node.js
4. Deploy automatically
5. Get your URL: `https://your-app.railway.app`

### 3. Render (⭐ Free Tier - 5 minutes)

1. Go to [render.com](https://render.com)
2. Click "New Web Service"
3. Connect GitHub repository
4. Settings:
   - **Build Command**: `npm ci`
   - **Start Command**: `node app.js`
   - **Environment**: `NODE_ENV=production`
5. Click "Create Web Service"

### 4. VPS (⭐ Most Control - 15 minutes)

```bash
# On your server (Ubuntu/Debian)
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt-get install -y nodejs

# Install PM2
sudo npm install -g pm2

# Clone and deploy
git clone <your-repo-url>
cd internet-connectivity-checker
npm ci

# Start with PM2
pm2 start app.js --name "internet-connectivity-checker"
pm2 startup
pm2 save

# Access your app
curl http://localhost:5000
```

---

## 🔧 Quick Setup Commands

### Environment Setup
```bash
# Copy environment file
cp .env.example .env

# Edit with your settings
nano .env
```

### SSL Setup (VPS)
```bash
# Install Nginx and SSL
sudo apt install nginx certbot python3-certbot-nginx -y
sudo certbot --nginx -d your-domain.com
```

### Database Backup
```bash
# Create backup script
mkdir -p backups
echo "cp backend/connectivity.db backups/backup_$(date +%Y%m%d_%H%M%S).db" > backup.sh
chmod +x backup.sh

# Run backup
./backup.sh
```

---

## 📊 Monitoring Commands

### PM2 Monitoring
```bash
pm2 monit          # Real-time monitoring
pm2 logs           # View logs
pm2 restart        # Restart app
pm2 status         # Check status
```

### Docker Monitoring
```bash
docker-compose logs -f    # View logs
docker-compose ps         # Check status
docker-compose restart    # Restart services
```

---

## 🌐 Access Your App

After deployment, access your app at:
- **Local**: http://localhost:5000
- **VPS**: http://your-server-ip:5000
- **Domain**: https://your-domain.com
- **Railway**: https://your-app.railway.app
- **Render**: https://your-app.onrender.com

---

## ⚡ One-Click Deployment Scripts

### Docker Deploy Script
```bash
#!/bin/bash
echo "🚀 Deploying Internet Connectivity Checker with Docker..."

# Build and start
docker-compose up -d --build

# Wait for startup
echo "⏳ Waiting for app to start..."
sleep 10

# Check health
if curl -f http://localhost:5000/api/health; then
    echo "✅ Deployment successful!"
    echo "🌐 App available at: http://localhost:5000"
else
    echo "❌ Deployment failed!"
    docker-compose logs
fi
```

### PM2 Deploy Script
```bash
#!/bin/bash
echo "🚀 Deploying Internet Connectivity Checker with PM2..."

# Install dependencies
npm ci --production

# Start with PM2
pm2 start ecosystem.config.js

# Save PM2 config
pm2 save

# Check status
pm2 status

echo "✅ Deployment complete!"
echo "🌐 App available at: http://localhost:5000"
```

---

## 🔍 Health Check

```bash
# Test your deployment
curl http://localhost:5000/api/health

# Expected response:
# {"status":"OK","timestamp":"2026-05-04T19:26:15.434Z"}
```

---

## 🚨 Troubleshooting

### Port Already in Use
```bash
# Find process using port 5000
sudo lsof -i :5000

# Kill it
sudo kill -9 <PID>
```

### Permission Issues
```bash
# Fix file permissions
chmod +x app.js
chmod 664 backend/connectivity.db
```

### Memory Issues
```bash
# Increase Node.js memory
node --max-old-space-size=4096 app.js
```

---

## 📱 Mobile Testing

After deployment, test on mobile:
1. Open browser on mobile device
2. Navigate to your app URL
3. Test responsive design
4. Verify all features work

---

## 🎉 Success!

Your Internet Connectivity Checker is now deployed! 🎊

**Features Available:**
- ✅ Real-time connection monitoring
- ✅ Responsive design (mobile, tablet, desktop)
- ✅ Export to PDF
- ✅ Clear history
- ✅ Connection statistics
- ✅ All bug fixes applied

**Next Steps:**
- 🔧 Configure custom domain
- 📊 Set up monitoring
- 🔒 Enable SSL (if not already)
- 📱 Test on mobile devices
- 👥 Share with users

---

**Need help?** Check the full [DEPLOYMENT_GUIDE.md](./DEPLOYMENT_GUIDE.md) for detailed instructions.
