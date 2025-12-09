# VPS Management Guide

Quick reference for managing your AnarchyHaxball server on VPS.

## Connecting to VPS

### Windows PowerShell
```powershell
ssh username@your-vps-ip
```

### Windows (PuTTY)
- Host: your-vps-ip
- Port: 22
- Username: your-username
- Password: your-password

## File Transfer

### Upload Files (SCP - PowerShell)
```powershell
# Upload entire project (exclude node_modules)
scp -r -o "StrictHostKeyChecking=no" src/ config.ts package.json tsconfig.json maps/ username@vps-ip:~/anarchyhaxball/

# Upload single file
scp config.ts username@vps-ip:~/anarchyhaxball/
```

### Download Files (SCP - PowerShell)
```powershell
# Download database backup
scp username@vps-ip:~/anarchyhaxball/db.sqlite ./backup.sqlite
```

### Using WinSCP (GUI)
1. Connect to VPS
2. Navigate to `~/anarchyhaxball`
3. Drag and drop files

## Service Management

### Start/Stop/Restart
```bash
sudo systemctl start anarchyhaxball    # Start
sudo systemctl stop anarchyhaxball     # Stop
sudo systemctl restart anarchyhaxball  # Restart
sudo systemctl status anarchyhaxball   # Check status
```

### View Logs
```bash
# Real-time logs
sudo journalctl -u anarchyhaxball -f

# Last 100 lines
sudo journalctl -u anarchyhaxball -n 100

# Logs from today
sudo journalctl -u anarchyhaxball --since today

# Logs from specific time
sudo journalctl -u anarchyhaxball --since "2024-01-01 10:00:00"
```

### Enable/Disable Auto-Start
```bash
sudo systemctl enable anarchyhaxball   # Start on boot
sudo systemctl disable anarchyhaxball  # Don't start on boot
```

## Updating Server

### Quick Update Script
```bash
cd ~/anarchyhaxball
npm install          # Install new dependencies
npm run build        # Rebuild
sudo systemctl restart anarchyhaxball  # Restart
```

### Manual Update Steps
1. Upload new files to VPS
2. SSH into VPS
3. `cd ~/anarchyhaxball`
4. `npm install`
5. `npm run build`
6. `sudo systemctl restart anarchyhaxball`
7. `sudo systemctl status anarchyhaxball` (verify it's running)

## Database Management

### Backup Database
```bash
# On VPS
cp ~/anarchyhaxball/db.sqlite ~/anarchyhaxball/db.sqlite.backup.$(date +%Y%m%d)

# Download to local
scp username@vps-ip:~/anarchyhaxball/db.sqlite ./backup.sqlite
```

### View Database
```bash
sqlite3 ~/anarchyhaxball/db.sqlite
# .tables
# SELECT * FROM players LIMIT 10;
# .exit
```

## Monitoring

### Check if Server is Running
```bash
sudo systemctl status anarchyhaxball
```

### Check Resource Usage
```bash
# CPU and Memory
top
# Or
htop  # (install with: sudo apt-get install htop)

# Disk space
df -h

# Process info
ps aux | grep node
```

### Check Network
```bash
# Active connections
netstat -tulpn

# Check if port is in use
sudo lsof -i :PORT
```

## Troubleshooting

### Server Not Starting
1. Check logs: `sudo journalctl -u anarchyhaxball -n 100`
2. Test manually: `cd ~/anarchyhaxball && npm start`
3. Check config.ts: `cat ~/anarchyhaxball/config.ts`
4. Check permissions: `ls -la ~/anarchyhaxball`

### Permission Errors
```bash
sudo chown -R $USER:$USER ~/anarchyhaxball
chmod +x ~/anarchyhaxball/setup-ubuntu.sh
```

### Rebuild Native Modules
```bash
cd ~/anarchyhaxball
npm rebuild @koush/wrtc sqlite3
```

### Clear npm Cache
```bash
npm cache clean --force
rm -rf node_modules package-lock.json
npm install
```

## Useful Commands

### Find Files
```bash
find ~/anarchyhaxball -name "*.ts"
find ~/anarchyhaxball -name "db.sqlite"
```

### Edit Files
```bash
nano ~/anarchyhaxball/config.ts
# Or
vi ~/anarchyhaxball/config.ts
```

### View File Contents
```bash
cat ~/anarchyhaxball/config.ts
less ~/anarchyhaxball/config.ts
```

### Check Disk Space
```bash
df -h
du -sh ~/anarchyhaxball
```

## Automated Backup Script

Create a backup script:

```bash
nano ~/backup-anarchyhaxball.sh
```

Paste:
```bash
#!/bin/bash
BACKUP_DIR=~/backups
mkdir -p $BACKUP_DIR
cp ~/anarchyhaxball/db.sqlite $BACKUP_DIR/db.sqlite.$(date +%Y%m%d_%H%M%S)
# Keep only last 7 days
find $BACKUP_DIR -name "db.sqlite.*" -mtime +7 -delete
```

Make executable:
```bash
chmod +x ~/backup-anarchyhaxball.sh
```

Add to crontab (daily backup at 2 AM):
```bash
crontab -e
# Add this line:
0 2 * * * ~/backup-anarchyhaxball.sh
```

## Quick Reference Card

```
┌─────────────────────────────────────────┐
│  AnarchyHaxball VPS Management         │
├─────────────────────────────────────────┤
│  Start:   sudo systemctl start ...     │
│  Stop:    sudo systemctl stop ...      │
│  Restart: sudo systemctl restart ...   │
│  Status:  sudo systemctl status ...    │
│  Logs:    sudo journalctl -u ... -f    │
│  Update:  npm install && npm run build│
└─────────────────────────────────────────┘
```

