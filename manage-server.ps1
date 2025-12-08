# PowerShell script to manage AnarchyHaxball server on VPS
# Usage: .\manage-server.ps1 -VpsIp "YOUR_IP" -Username "YOUR_USERNAME" -Action "status"
# Actions: status, start, stop, restart, logs, update, backup

param(
    [Parameter(Mandatory=$true)]
    [string]$VpsIp,
    
    [Parameter(Mandatory=$true)]
    [string]$Username,
    
    [Parameter(Mandatory=$true)]
    [ValidateSet("status", "start", "stop", "restart", "logs", "update", "backup")]
    [string]$Action
)

$ProjectPath = "~/anarchyhaxball"

Write-Host "=======================================" -ForegroundColor Cyan
Write-Host "  AnarchyHaxball - Server Manager" -ForegroundColor Cyan
Write-Host "=======================================" -ForegroundColor Cyan
Write-Host "VPS: $Username@$VpsIp" -ForegroundColor Yellow
Write-Host "Action: $Action" -ForegroundColor Yellow
Write-Host ""

switch ($Action) {
    "status" {
        Write-Host "Checking server status..." -ForegroundColor Cyan
        ssh -o "StrictHostKeyChecking=no" "$Username@$VpsIp" "sudo systemctl status anarchyhaxball"
    }
    
    "start" {
        Write-Host "Starting server..." -ForegroundColor Green
        ssh -o "StrictHostKeyChecking=no" "$Username@$VpsIp" "sudo systemctl start anarchyhaxball"
        Start-Sleep -Seconds 2
        ssh -o "StrictHostKeyChecking=no" "$Username@$VpsIp" "sudo systemctl status anarchyhaxball --no-pager"
    }
    
    "stop" {
        Write-Host "Stopping server..." -ForegroundColor Yellow
        ssh -o "StrictHostKeyChecking=no" "$Username@$VpsIp" "sudo systemctl stop anarchyhaxball"
        Start-Sleep -Seconds 2
        ssh -o "StrictHostKeyChecking=no" "$Username@$VpsIp" "sudo systemctl status anarchyhaxball --no-pager"
    }
    
    "restart" {
        Write-Host "Restarting server..." -ForegroundColor Cyan
        ssh -o "StrictHostKeyChecking=no" "$Username@$VpsIp" "sudo systemctl restart anarchyhaxball"
        Start-Sleep -Seconds 2
        ssh -o "StrictHostKeyChecking=no" "$Username@$VpsIp" "sudo systemctl status anarchyhaxball --no-pager"
    }
    
    "logs" {
        Write-Host "Showing last 50 lines of logs..." -ForegroundColor Cyan
        Write-Host "Press Ctrl+C to exit" -ForegroundColor Yellow
        Write-Host ""
        ssh -o "StrictHostKeyChecking=no" "$Username@$VpsIp" "sudo journalctl -u anarchyhaxball -n 50 -f"
    }
    
    "update" {
        Write-Host "Updating server..." -ForegroundColor Cyan
        Write-Host "1. Installing dependencies..." -ForegroundColor Yellow
        ssh -o "StrictHostKeyChecking=no" "$Username@$VpsIp" "cd $ProjectPath && npm install"
        
        Write-Host "2. Building project..." -ForegroundColor Yellow
        ssh -o "StrictHostKeyChecking=no" "$Username@$VpsIp" "cd $ProjectPath && npm run build"
        
        Write-Host "3. Restarting service..." -ForegroundColor Yellow
        ssh -o "StrictHostKeyChecking=no" "$Username@$VpsIp" "sudo systemctl restart anarchyhaxball"
        
        Write-Host "4. Checking status..." -ForegroundColor Yellow
        Start-Sleep -Seconds 2
        ssh -o "StrictHostKeyChecking=no" "$Username@$VpsIp" "sudo systemctl status anarchyhaxball --no-pager"
        
        Write-Host ""
        Write-Host "Update complete!" -ForegroundColor Green
    }
    
    "backup" {
        $backupName = "db.sqlite.backup.$(Get-Date -Format 'yyyyMMdd_HHmmss')"
        Write-Host "Creating database backup..." -ForegroundColor Cyan
        ssh -o "StrictHostKeyChecking=no" "$Username@$VpsIp" "cd $ProjectPath && cp db.sqlite $backupName"
        
        Write-Host "Downloading backup..." -ForegroundColor Yellow
        scp -o "StrictHostKeyChecking=no" "$Username@$VpsIp`:$ProjectPath/$backupName" "./$backupName"
        
        Write-Host "Backup saved as: $backupName" -ForegroundColor Green
    }
}

Write-Host ""
Write-Host "Done!" -ForegroundColor Green

