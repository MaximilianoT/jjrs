# 🚀 Quick Deployment Guide - AnarchyHaxball

**Simple step-by-step guide to deploy your server to VPS**

---

## 📋 What You Need

1. **VPS Details:**
   - VPS IP address: `_________________`
   - VPS Username: `_________________`
   - VPS Password: `_________________` (or SSH key)

2. **Haxball Token:**
   - Get from: https://haxball.com/headlesstoken
   - Your token: `_________________`

---

## 🎯 Step 1: Prepare Your Local Files

### 1.1 Build the Project Locally (Optional but Recommended)

```powershell
# In PowerShell, from your project directory
npm run build
```

This compiles TypeScript to JavaScript. You can test locally first.

### 1.2 Make Sure config.ts Has Your Token

Edit `config.ts` and make sure it has:
- Your Haxball headless token
- Correct room name
- Max players setting

---

## 📤 Step 2: Upload Files to VPS

### Option A: Using PowerShell Script (Easiest)

```powershell
# Run the upload script
.\upload-to-vps.ps1 -VpsIp "YOUR_VPS_IP" -Username "YOUR_USERNAME"
```

**Example:**
```powershell
.\upload-to-vps.ps1 -VpsIp "192.168.1.100" -Username "root"
```

The script will:
- Upload all necessary files
- Skip `node_modules` and `dist` (we'll install on VPS)
- Show progress

### Option B: Manual Upload with SCP

```powershell
# Upload files (from project directory)
scp -r src/ config.ts package.json package-lock.json tsconfig.json run.ts index.ts maps/ setup-ubuntu.sh YOUR_USERNAME@YOUR_VPS_IP:~/anarchyhaxball/
```

### Option C: Using WinSCP (GUI - Easiest for Beginners)

1. Download WinSCP: https://winscp.net/
2. Connect to your VPS:
   - Host: Your VPS IP
   - Username: Your VPS username
   - Password: Your VPS password
3. Navigate to `~/anarchyhaxball` on the server (create it if it doesn't exist)
4. Drag and drop these folders/files from your local project:
   - `src/` folder
   - `maps/` folder
   - `config.ts`
   - `package.json`
   - `package-lock.json`
   - `tsconfig.json`
   - `run.ts`
   - `index.ts`
   - `setup-ubuntu.sh`
   - **DO NOT upload:** `node_modules/`, `dist/`, `.git/`

---

## 🔧 Step 3: Connect to VPS and Set Up

### 3.1 Connect via SSH

**Windows PowerShell:**
```powershell
ssh YOUR_USERNAME@YOUR_VPS_IP
```

**Example:**
```powershell
ssh root@192.168.1.100
```

### 3.2 Navigate to Project Directory

```bash
cd ~/anarchyhaxball
```

If the directory doesn't exist:
```bash
mkdir -p ~/anarchyhaxball
cd ~/anarchyhaxball
```

### 3.3 Run Setup Script

```bash
# Make script executable
chmod +x setup-ubuntu.sh

# Run setup (this installs Node.js, npm, and dependencies)
./setup-ubuntu.sh
```

This will take 5-10 minutes. It will:
- ✅ Install Node.js 18+ if needed
- ✅ Install npm dependencies
- ✅ Build native modules
- ✅ Verify everything is working

### 3.4 Build the Project

```bash
npm run build
```

This compiles TypeScript to JavaScript.

### 3.5 Test Run (Optional)

```bash
npm start
```

You should see the server starting. Press `Ctrl+C` to stop.

---

## ⚙️ Step 4: Set Up as a Service (Auto-Start)

### 4.1 Create Service File

```bash
sudo nano /etc/systemd/system/anarchyhaxball.service
```

Paste this (replace `YOUR_USERNAME` with your actual username):

```ini
[Unit]
Description=AnarchyHaxball Server
After=network.target

[Service]
Type=simple
User=YOUR_USERNAME
WorkingDirectory=/home/YOUR_USERNAME/anarchyhaxball
Environment="NODE_ENV=production"
ExecStart=/usr/bin/npm start
Restart=always
RestartSec=10
StandardOutput=journal
StandardError=journal

[Install]
WantedBy=multi-user.target
```

**Important:** Replace `YOUR_USERNAME` with your actual VPS username!

**To find your username:**
```bash
whoami
```

**To find your home directory:**
```bash
echo $HOME
```

**Example:** If your username is `root`, the file should have:
- `User=root`
- `WorkingDirectory=/root/anarchyhaxball`

Save and exit: `Ctrl+X`, then `Y`, then `Enter`

### 4.2 Enable and Start Service

```bash
# Reload systemd
sudo systemctl daemon-reload

# Enable service (starts on boot)
sudo systemctl enable anarchyhaxball

# Start the service
sudo systemctl start anarchyhaxball

# Check if it's running
sudo systemctl status anarchyhaxball
```

You should see `active (running)` in green.

---

## ✅ Step 5: Verify It's Working

### 5.1 Check Service Status

```bash
sudo systemctl status anarchyhaxball
```

### 5.2 View Logs

```bash
# Real-time logs
sudo journalctl -u anarchyhaxball -f

# Last 50 lines
sudo journalctl -u anarchyhaxball -n 50
```

### 5.3 Test in Haxball

1. Go to https://www.haxball.com/headless
2. Your room should appear in the list (if `public: true` in config.ts)
3. Or join directly using the room link

---

## 🎮 Managing Your Server

### Start/Stop/Restart

```bash
sudo systemctl start anarchyhaxball    # Start
sudo systemctl stop anarchyhaxball     # Stop
sudo systemctl restart anarchyhaxball  # Restart
sudo systemctl status anarchyhaxball   # Check status
```

### View Logs

```bash
# Follow logs in real-time
sudo journalctl -u anarchyhaxball -f

# Last 100 lines
sudo journalctl -u anarchyhaxball -n 100

# Logs from today
sudo journalctl -u anarchyhaxball --since today
```

### Update Server (After Making Code Changes)

1. **Upload new files** (same as Step 2)
2. **On VPS:**
   ```bash
   cd ~/anarchyhaxball
   npm install          # Install new dependencies (if package.json changed)
   npm run build        # Rebuild
   sudo systemctl restart anarchyhaxball  # Restart
   sudo systemctl status anarchyhaxball   # Verify it's running
   ```

---

## 💾 Database Backup

### Create Backup

```bash
# On VPS
cp ~/anarchyhaxball/db.sqlite ~/anarchyhaxball/db.sqlite.backup.$(date +%Y%m%d)
```

### Download Backup to Local

```powershell
# From Windows PowerShell
scp YOUR_USERNAME@YOUR_VPS_IP:~/anarchyhaxball/db.sqlite ./db.sqlite.backup
```

---

## 🔍 Troubleshooting

### Server Won't Start

1. **Check logs:**
   ```bash
   sudo journalctl -u anarchyhaxball -n 100
   ```

2. **Test manually:**
   ```bash
   cd ~/anarchyhaxball
   npm start
   ```

3. **Check config.ts:**
   ```bash
   cat ~/anarchyhaxball/config.ts
   ```
   Make sure token is correct.

### Permission Errors

```bash
sudo chown -R $USER:$USER ~/anarchyhaxball
```

### Service Keeps Crashing

1. Check logs: `sudo journalctl -u anarchyhaxball -n 100`
2. Verify config.ts has valid token
3. Check if all dependencies installed: `cd ~/anarchyhaxball && npm install`

### Can't Connect via SSH

- Make sure port 22 is open in VPS firewall
- Check VPS provider's firewall settings
- Verify IP address is correct

---

## 📝 Quick Reference Card

```bash
# Service Management
sudo systemctl start anarchyhaxball      # Start
sudo systemctl stop anarchyhaxball       # Stop
sudo systemctl restart anarchyhaxball    # Restart
sudo systemctl status anarchyhaxball     # Status

# Logs
sudo journalctl -u anarchyhaxball -f     # Follow logs
sudo journalctl -u anarchyhaxball -n 100 # Last 100 lines

# Update
cd ~/anarchyhaxball && npm install && npm run build && sudo systemctl restart anarchyhaxball

# Backup Database
cp ~/anarchyhaxball/db.sqlite ~/anarchyhaxball/db.sqlite.backup.$(date +%Y%m%d)
```

---

## 🎉 You're Done!

Your server should now be running! Check the logs to make sure everything is working:

```bash
sudo journalctl -u anarchyhaxball -f
```

**Need Help?** Check the logs first: `sudo journalctl -u anarchyhaxball -n 100`

