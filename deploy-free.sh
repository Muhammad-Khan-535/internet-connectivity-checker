#!/bin/bash

echo "🆓 Deploying Internet Connectivity Checker for FREE"
echo "=================================================="

# Check if git is initialized
if [ ! -d ".git" ]; then
    echo "🔧 Initializing Git repository..."
    git init
    git add .
    git commit -m "Initial commit"
    echo ""
    echo "❗ IMPORTANT: Next steps:"
    echo "1. Create GitHub repository at https://github.com/new"
    echo "2. Run: git remote add origin <your-repo-url>"
    echo "3. Run: git push -u origin main"
    echo "4. Then run: ./deploy-free.sh"
    exit 0
fi

# Check if remote is set
if ! git remote get-url origin &>/dev/null; then
    echo "❗ No Git remote found. Please set up GitHub repository first:"
    echo "1. Create repository at https://github.com/new"
    echo "2. Run: git remote add origin <your-repo-url>"
    echo "3. Run: git push -u origin main"
    exit 1
fi

# Add all files and commit
echo "📦 Preparing files for deployment..."
git add .
git commit -m "Ready for free deployment - Railway/Render"

# Push to GitHub
echo "📤 Pushing to GitHub..."
git push origin main

echo ""
echo "✅ Files pushed to GitHub!"
echo ""
echo "🚀 Next - Choose your free deployment platform:"
echo ""
echo "⭐ RAILWAY (Recommended):"
echo "1. Go to https://railway.app"
echo "2. Login with GitHub"
echo "3. Click 'New Project' → 'Deploy from GitHub repo'"
echo "4. Select your repository"
echo "5. Click 'Deploy'"
echo "6. Your app will be at: https://your-app.railway.app"
echo ""
echo "🎨 RENDER (Alternative):"
echo "1. Go to https://render.com"
echo "2. Sign up with GitHub"
echo "3. Click 'New +' → 'Web Service'"
echo "4. Connect your repository"
echo "5. Build: npm ci"
echo "6. Start: node app.js"
echo "7. Your app will be at: https://your-app.onrender.com"
echo ""
echo "📋 Environment Variables to add:"
echo "NODE_ENV=production"
echo "PORT=5000"
echo ""
echo "🎉 Your app includes:"
echo "✅ Responsive design for all devices"
echo "✅ All bug fixes (test count, duplicates, clear history)"
echo "✅ Real-time connection monitoring"
echo "✅ Export to PDF"
echo "✅ SSL/HTTPS automatically"
echo ""
echo "🚀 Happy free deployment!"
