# Internet Connectivity Checker - Desktop Application

## Overview
This guide explains how to build and distribute the Internet Connectivity Checker as a desktop application using Electron.

## Prerequisites
- Node.js (v16 or higher)
- npm or yarn
- Git

## Development Setup

### 1. Install Dependencies
```bash
cd frontend
npm install
```

### 2. Development Mode
Run the application in development mode with hot reload:
```bash
npm run electron-dev
```

### 3. Production Build
Build the React app and run Electron:
```bash
npm run electron
```

## Building for Distribution

### Windows
```bash
# Build for Windows (x64 and ia32)
npm run dist-win

# Output: dist/*.exe and installer
```

### macOS
```bash
# Build for macOS (x64 and arm64)
npm run dist-mac

# Output: dist/*.dmg
```

### Linux
```bash
# Build for Linux (AppImage and deb)
npm run dist-linux

# Output: dist/*.AppImage and dist/*.deb
```

### All Platforms
```bash
# Build for all platforms
npm run dist
```

## Distribution Files
After building, you'll find installers in the `dist/` folder:

### Windows
- `Internet Connectivity Checker Setup x.x.x.exe` - NSIS installer
- Supports both x64 and ia32 architectures

### macOS
- `Internet Connectivity Checker-x.x.x.dmg` - DMG installer
- Supports both Intel and Apple Silicon

### Linux
- `Internet Connectivity Checker-x.x.x.AppImage` - Portable AppImage
- `internet-connectivity-checker_x.x.x_amd64.deb` - Debian package

## Application Features

### Desktop-Specific Features
- Native window controls (minimize, maximize, close)
- Menu bar with File, View, and Help menus
- Keyboard shortcuts:
  - `Ctrl+Q` / `Cmd+Q`: Quit application
  - `Ctrl+R` / `Cmd+R`: Reload application
  - `Ctrl+Shift+I` / `Alt+Cmd+I`: Toggle Developer Tools
- Automatic backend server management
- Cross-platform compatibility

### Security Features
- Context isolation enabled
- Node integration disabled in renderer
- Secure preload script for IPC communication
- Automatic backend process cleanup on exit

## Installation for End Users

### Windows
1. Download `Internet Connectivity Checker Setup x.x.x.exe`
2. Run the installer
3. Follow the installation wizard
4. Launch from Start Menu or Desktop

### macOS
1. Download `Internet Connectivity Checker-x.x.x.dmg`
2. Open the DMG file
3. Drag the app to Applications folder
4. Launch from Launchpad or Applications folder

### Linux
#### AppImage (Recommended)
1. Download `Internet Connectivity Checker-x.x.x.AppImage`
2. Make it executable: `chmod +x *.AppImage`
3. Run directly: `./Internet Connectivity Checker-x.x.x.AppImage`

#### Debian Package
1. Download `internet-connectivity-checker_x.x.x_amd64.deb`
2. Install: `sudo dpkg -i *.deb`
3. Launch from Applications menu

## Troubleshooting

### Common Issues

#### Backend Server Not Starting
- Ensure Node.js is installed
- Check firewall permissions
- Verify port 3000 is not in use

#### Application Won't Start
- Check system requirements (Node.js 16+)
- Verify all dependencies are installed
- Check console for error messages

#### Build Errors
- Clear node_modules: `rm -rf node_modules`
- Reinstall dependencies: `npm install`
- Ensure sufficient disk space

### Development Tips
- Use `npm run electron-dev` for development
- Check browser console for debugging
- Use `npm run build` to test production build locally

## Publishing

### Automatic Updates (Future Enhancement)
To enable auto-updates, configure update servers in electron-builder:

```json
"publish": {
  "provider": "github",
  "owner": "your-username",
  "repo": "internet-connectivity-checker"
}
```

### Code Signing (Production)
For production distribution:
- Windows: Acquire code signing certificate
- macOS: Register for Apple Developer Program
- Linux: Consider GPG signing

## Support
For issues and support:
1. Check the troubleshooting section
2. Review console logs
3. Verify system requirements
4. Contact support with system information

## System Requirements
- **Windows**: Windows 10 or later
- **macOS**: macOS 10.14 or later
- **Linux**: Ubuntu 18.04 or equivalent
- **RAM**: Minimum 4GB, recommended 8GB
- **Storage**: 100MB free space
- **Network**: Internet connection for testing
