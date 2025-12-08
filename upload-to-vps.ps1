# PowerShell script to upload AnarchyHaxball to VPS
# Usage: .\upload-to-vps.ps1 -VpsIp "YOUR_IP" -Username "YOUR_USERNAME"
# Example: .\upload-to-vps.ps1 -VpsIp "192.168.1.100" -Username "root"

param(
    [Parameter(Mandatory=$true)]
    [string]$VpsIp,
    
    [Parameter(Mandatory=$true)]
    [string]$Username,
    
    [Parameter(Mandatory=$false)]
    [string]$ProjectPath = "~/anarchyhaxball"
)

Write-Host "=======================================" -ForegroundColor Cyan
Write-Host "  AnarchyHaxball - VPS Upload Script" -ForegroundColor Cyan
Write-Host "=======================================" -ForegroundColor Cyan
Write-Host ""

# Check if we're in the project directory
if (-not (Test-Path "package.json")) {
    Write-Host "Error: package.json not found. Run this script from the project root." -ForegroundColor Red
    exit 1
}

Write-Host "Uploading files to VPS..." -ForegroundColor Yellow
Write-Host "VPS: $Username@$VpsIp" -ForegroundColor Yellow
Write-Host "Path: $ProjectPath" -ForegroundColor Yellow
Write-Host ""

# Files and directories to upload (excluding node_modules, dist, .git)
$filesToUpload = @(
    "src",
    "maps",
    "config.ts",
    "package.json",
    "package-lock.json",
    "tsconfig.json",
    "run.ts",
    "index.ts",
    "setup-ubuntu.sh",
    "anarchyhaxball.service"
)

Write-Host "Files to upload:" -ForegroundColor Green
foreach ($file in $filesToUpload) {
    if (Test-Path $file) {
        Write-Host "  ✓ $file" -ForegroundColor Green
    } else {
        Write-Host "  ✗ $file (not found)" -ForegroundColor Yellow
    }
}

Write-Host ""
$confirm = Read-Host "Continue with upload? (y/n)"
if ($confirm -ne "y" -and $confirm -ne "Y") {
    Write-Host "Upload cancelled." -ForegroundColor Yellow
    exit 0
}

Write-Host ""
Write-Host "Uploading files..." -ForegroundColor Cyan

# Create directory on VPS if it doesn't exist
Write-Host "Creating directory on VPS..." -ForegroundColor Yellow
ssh -o "StrictHostKeyChecking=no" "$Username@$VpsIp" "mkdir -p $ProjectPath"

# Upload each file/directory
foreach ($file in $filesToUpload) {
    if (Test-Path $file) {
        Write-Host "Uploading $file..." -ForegroundColor Yellow
        scp -r -o "StrictHostKeyChecking=no" "$file" "${Username}@${VpsIp}:${ProjectPath}/"
        if ($LASTEXITCODE -eq 0) {
            Write-Host "  ✓ $file uploaded" -ForegroundColor Green
        } else {
            Write-Host "  ✗ Failed to upload $file" -ForegroundColor Red
        }
    }
}

Write-Host ""
Write-Host "=======================================" -ForegroundColor Cyan
Write-Host "  Upload Complete!" -ForegroundColor Green
Write-Host "=======================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "Next steps on VPS:" -ForegroundColor Yellow
Write-Host "  1. SSH into VPS: ssh $Username@$VpsIp" -ForegroundColor White
Write-Host "  2. cd $ProjectPath" -ForegroundColor White
Write-Host "  3. chmod +x setup-ubuntu.sh" -ForegroundColor White
Write-Host "  4. ./setup-ubuntu.sh" -ForegroundColor White
Write-Host "  5. npm run build" -ForegroundColor White
Write-Host "  6. sudo systemctl start anarchyhaxball" -ForegroundColor White
Write-Host ""

