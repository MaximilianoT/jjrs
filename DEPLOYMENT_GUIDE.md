# VPS Deployment Guide - AnarchyHaxball

This guide will help you deploy and manage your AnarchyHaxball server on a VPS.

## Prerequisites

- A VPS running Ubuntu 20.04+ (or similar Linux distribution)
- SSH access to your VPS
- A Haxball headless token from https://haxball.com/headlesstoken

## Step 1: Connect to Your VPS

### Using SSH (Windows PowerShell or Command Prompt)

```bash
ssh username@your-vps-ip
# Example: ssh root@192.168.1.100
```

### Using SSH (Windows with PuTTY/WinSCP)

1. Download PuTTY or WinSCP
2. Enter your VPS IP address
3. Enter your username and password

## Step 2: Initial Server Setup

Once connected to your VPS, run these commands:

```bash
# Update system packages
sudo apt-get update
sudo apt-get upgrade -y

# Create a directory for your project
mkdir -p ~/anarchyhaxball
cd ~/anarchyhaxball
```

## Step 3: Upload Your Project Files

### Option A: Using SCP (from Windows PowerShell)

From your local Windows machine (in the project directory):

```powershell
# Upload entire project (excluding node_modules)
scp -r -o "StrictHostKeyChecking=no" * username@your-vps-ip:~/anarchyhaxball/

# Or upload specific files/folders
scp -r src/ config.ts package.json tsconfig.json maps/ username@your-vps-ip:~/anarchyhaxball/
```

### Option B: Using WinSCP (GUI)

1. Open WinSCP
2. Connect to your VPS
3. Navigate to `~/anarchyhaxball` on the server
4. Drag and drop your project files (excluding `node_modules` and `dist`)

### Option C: Using Git (Recommended)

If your project is in a Git repository:

```bash
# On VPS
cd ~/anarchyhaxball
git clone your-repository-url .
# Or if you have SSH keys set up:
git clone git@github.com:yourusername/yourrepo.git .
```

### Option D: Using rsync (from Windows with WSL or Git Bash)

```bash
rsync -avz --exclude 'node_modules' --exclude 'dist' --exclude '.git' ./ username@your-vps-ip:~/anarchyhaxball/
```

## Step 4: Install Dependencies on VPS

```bash
cd ~/anarchyhaxball

# Make setup script executable
chmod +x setup-ubuntu.sh

# Run the setup script (installs Node.js, npm, and dependencies)
./setup-ubuntu.sh
```

The script will:
- Install build tools
- Install Node.js 18+ if needed
- Install npm dependencies
- Rebuild native modules

## Step 5: Configure Your Server

```bash
# Edit config.ts with your Haxball token
nano config.ts
# Or use: vi config.ts
```

Make sure your `config.ts` has:
- Your Haxball headless token
- Correct room name
- Desired max players

## Step 6: Build the Project

```bash
# Build TypeScript to JavaScript
npm run build
```

## Step 7: Test Run (Optional)

Test if the server starts correctly:

```bash
npm start
```

Press `Ctrl+C` to stop the test run.

## Step 8: Set Up as a Service (Recommended)

### Create Systemd Service

```bash
sudo nano /etc/systemd/system/anarchyhaxball.service
```

Paste this content (adjust paths if needed):

```ini
[Unit]
Description=AnarchyHaxball Server
After=network.target

[Service]
Type=simple
User=your-username
WorkingDirectory=/home/your-username/anarchyhaxball
Environment="NODE_ENV=production"
ExecStart=/usr/bin/npm start
Restart=always
RestartSec=10
StandardOutput=journal
StandardError=journal

[Install]
WantedBy=multi-user.target
```

**Important:** Replace:
- `your-username` with your actual VPS username
- `/home/your-username/anarchyhaxball` with your actual project path

### Enable and Start the Service

```bash
# Reload systemd
sudo systemctl daemon-reload

# Enable service (starts on boot)
sudo systemctl enable anarchyhaxball

# Start the service
sudo systemctl start anarchyhaxball

# Check status
sudo systemctl status anarchyhaxball
```

## Step 9: Managing Your Server

### View Server Logs

```bash
# View recent logs
sudo journalctl -u anarchyhaxball -n 50

# Follow logs in real-time
sudo journalctl -u anarchyhaxball -f

# View logs from today
sudo journalctl -u anarchyhaxball --since today
```

### Control the Service

```bash
# Start server
sudo systemctl start anarchyhaxball

# Stop server
sudo systemctl stop anarchyhaxball

# Restart server
sudo systemctl restart anarchyhaxball

# Check status
sudo systemctl status anarchyhaxball

# Disable auto-start on boot
sudo systemctl disable anarchyhaxball

# Enable auto-start on boot
sudo systemctl enable anarchyhaxball
```

### Update Your Server

When you make changes to the code:

```bash
# 1. Upload new files (using one of the methods from Step 3)

# 2. On VPS, navigate to project directory
cd ~/anarchyhaxball

# 3. Install any new dependencies (if package.json changed)
npm install

# 4. Rebuild the project
npm run build

# 5. Restart the service
sudo systemctl restart anarchyhaxball

# 6. Check if it's running
sudo systemctl status anarchyhaxball
```

## Step 10: Database Management

Your database file is `db.sqlite` in the project directory.

### Backup Database

```bash
# Create backup
cp ~/anarchyhaxball/db.sqlite ~/anarchyhaxball/db.sqlite.backup.$(date +%Y%m%d_%H%M%S)

# Or download to your local machine
scp username@your-vps-ip:~/anarchyhaxball/db.sqlite ./db.sqlite.backup
```

### View Database (Optional)

```bash
# Install sqlite3 command-line tool
sudo apt-get install sqlite3

# View database
sqlite3 ~/anarchyhaxball/db.sqlite

# Example queries:
# .tables                    # List all tables
# SELECT * FROM players LIMIT 10;  # View players
# .exit                      # Exit sqlite3
```

## Troubleshooting

### Server Won't Start

1. Check logs: `sudo journalctl -u anarchyhaxball -n 100`
2. Check if port is in use: `sudo netstat -tulpn | grep :PORT`
3. Verify config.ts has valid token
4. Check file permissions: `ls -la ~/anarchyhaxball`

### Native Modules Not Building

```bash
cd ~/anarchyhaxball
npm rebuild @koush/wrtc sqlite3
```

### Permission Issues

```bash
# Fix ownership
sudo chown -R your-username:your-username ~/anarchyhaxball

# Fix permissions
chmod +x ~/anarchyhaxball/setup-ubuntu.sh
```

### Service Keeps Crashing

1. Check logs: `sudo journalctl -u anarchyhaxball -n 100`
2. Test manually: `cd ~/anarchyhaxball && npm start`
3. Check if config.ts is valid
4. Verify all dependencies are installed

## Quick Reference Commands

```bash
# Start server
sudo systemctl start anarchyhaxball

# Stop server
sudo systemctl stop anarchyhaxball

# Restart server
sudo systemctl restart anarchyhaxball

# View logs
sudo journalctl -u anarchyhaxball -f

# Check status
sudo systemctl status anarchyhaxball

# Update and restart
cd ~/anarchyhaxball && npm install && npm run build && sudo systemctl restart anarchyhaxball
```

## Security Tips

1. **Firewall**: Consider setting up UFW firewall
   ```bash
   sudo ufw enable
   sudo ufw allow 22/tcp  # SSH
   ```

2. **SSH Keys**: Use SSH keys instead of passwords
3. **Regular Updates**: Keep your VPS updated
   ```bash
   sudo apt-get update && sudo apt-get upgrade -y
   ```

4. **Backups**: Regularly backup your `db.sqlite` file

## Next Steps

- Monitor server performance
- Set up automated backups
- Configure log rotation
- Set up monitoring/alerting (optional)

---

**Need Help?** Check the logs first: `sudo journalctl -u anarchyhaxball -n 100`

