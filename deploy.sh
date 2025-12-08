#!/bin/bash
# Quick deployment script for AnarchyHaxball
# Usage: ./deploy.sh

set -e

echo "======================================="
echo "  AnarchyHaxball - Quick Deploy"
echo "======================================="
echo ""

# Colors
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

# Check if we're in the right directory
if [ ! -f "package.json" ]; then
    echo "Error: package.json not found. Run this script from the project root."
    exit 1
fi

# Install/update dependencies
echo ">> Installing dependencies..."
npm install

# Build project
echo ""
echo ">> Building project..."
npm run build

# Check if build succeeded
if [ ! -d "dist" ]; then
    echo "Error: Build failed - dist directory not found"
    exit 1
fi

echo ""
echo -e "${GREEN}✓ Build complete!${NC}"
echo ""
echo "Next steps:"
echo "  1. Upload files to VPS (excluding node_modules and dist)"
echo "  2. On VPS, run: npm install && npm run build"
echo "  3. Restart service: sudo systemctl restart anarchyhaxball"

