# 📦 VPS Setup - Quick Summary

## 🎯 What You Have Now

1. **QUICK_DEPLOY.md** - Step-by-step deployment guide
2. **upload-to-vps.ps1** - PowerShell script to upload files
3. **manage-server.ps1** - PowerShell script to manage server remotely
4. **DEPLOYMENT_GUIDE.md** - Detailed deployment guide
5. **VPS_MANAGEMENT.md** - Management reference

---

## 🚀 Quick Start (3 Steps)

### 1️⃣ Upload Files
```powershell
.\upload-to-vps.ps1 -VpsIp "YOUR_IP" -Username "YOUR_USERNAME"
```

### 2️⃣ Connect to VPS
```powershell
ssh YOUR_USERNAME@YOUR_VPS_IP
```

### 3️⃣ Run Setup
```bash
cd ~/anarchyhaxball
chmod +x setup-ubuntu.sh
./setup-ubuntu.sh
npm run build
```

Then set up the service (see QUICK_DEPLOY.md Step 4).

---

## 🎮 Daily Management

### Using PowerShell Script (Easiest)

```powershell
# Check status
.\manage-server.ps1 -VpsIp "YOUR_IP" -Username "YOUR_USERNAME" -Action status

# Start server
.\manage-server.ps1 -VpsIp "YOUR_IP" -Username "YOUR_USERNAME" -Action start

# Stop server
.\manage-server.ps1 -VpsIp "YOUR_IP" -Username "YOUR_USERNAME" -Action stop

# Restart server
.\manage-server.ps1 -VpsIp "YOUR_IP" -Username "YOUR_USERNAME" -Action restart

# View logs
.\manage-server.ps1 -VpsIp "YOUR_IP" -Username "YOUR_USERNAME" -Action logs

# Update server (after uploading new files)
.\manage-server.ps1 -VpsIp "YOUR_IP" -Username "YOUR_USERNAME" -Action update

# Backup database
.\manage-server.ps1 -VpsIp "YOUR_IP" -Username "YOUR_USERNAME" -Action backup
```

### Using SSH Commands

```bash
# Connect to VPS
ssh YOUR_USERNAME@YOUR_VPS_IP

# Service commands
sudo systemctl start anarchyhaxball      # Start
sudo systemctl stop anarchyhaxball       # Stop
sudo systemctl restart anarchyhaxball    # Restart
sudo systemctl status anarchyhaxball     # Status

# View logs
sudo journalctl -u anarchyhaxball -f     # Follow logs
sudo journalctl -u anarchyhaxball -n 100 # Last 100 lines
```

---

## 📝 Typical Workflow

### When You Make Code Changes:

1. **Build locally (optional):**
   ```powershell
   npm run build
   ```

2. **Upload to VPS:**
   ```powershell
   .\upload-to-vps.ps1 -VpsIp "YOUR_IP" -Username "YOUR_USERNAME"
   ```

3. **Update on VPS:**
   ```powershell
   .\manage-server.ps1 -VpsIp "YOUR_IP" -Username "YOUR_USERNAME" -Action update
   ```

That's it! The server will restart automatically.

---

## 🔍 Understanding the Files

### On Your Local Machine:
- `src/` - TypeScript source code
- `config.ts` - Server configuration (token, room name, etc.)
- `package.json` - Dependencies
- `tsconfig.json` - TypeScript configuration

### On VPS:
- Same files as local
- `node_modules/` - Installed dependencies (created by `npm install`)
- `dist/` - Compiled JavaScript (created by `npm run build`)
- `db.sqlite` - Database file (created when server runs)

---

## ⚠️ Important Notes

1. **Never upload `node_modules/`** - It's huge and platform-specific. Install on VPS instead.

2. **Never upload `dist/`** - It's generated from TypeScript. Build on VPS instead.

3. **Always backup `db.sqlite`** before major updates.

4. **Service runs automatically** - Once set up, the server starts on boot and restarts if it crashes.

5. **Check logs** if something goes wrong:
   ```bash
   sudo journalctl -u anarchyhaxball -n 100
   ```

---

## 🆘 Common Issues

### "Permission denied" when uploading
- Make sure you have SSH access
- Check username and IP are correct

### "Service won't start"
- Check logs: `sudo journalctl -u anarchyhaxball -n 100`
- Verify `config.ts` has valid token
- Make sure you're in the right directory on VPS

### "Can't connect via SSH"
- Check VPS firewall allows port 22
- Verify IP address is correct
- Check VPS provider's security settings

---

## 📚 Full Documentation

- **QUICK_DEPLOY.md** - Complete step-by-step guide
- **DEPLOYMENT_GUIDE.md** - Detailed deployment instructions
- **VPS_MANAGEMENT.md** - Management commands reference

---

**Need Help?** Check the logs first: `sudo journalctl -u anarchyhaxball -n 100`

