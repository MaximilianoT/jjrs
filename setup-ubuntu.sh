#!/bin/bash
# AnarchyHaxball Ubuntu/Linux setup script
# Run from the project root directory (where package.json is located)

set -e  # Exit on error

echo "======================================="
echo "  AnarchyHaxball - Ubuntu Setup"
echo "======================================="
echo ""

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Function to check if command exists
command_exists() {
    command -v "$1" >/dev/null 2>&1
}

# Function to check Node.js version
check_node_version() {
    if command_exists node; then
        NODE_VERSION=$(node -v | cut -d'v' -f2 | cut -d'.' -f1)
        if [ "$NODE_VERSION" -ge 18 ]; then
            return 0
        else
            return 1
        fi
    else
        return 1
    fi
}

# -----------------------------------------
# 1) Check if running as root (optional warning)
# -----------------------------------------
if [ "$EUID" -eq 0 ]; then
    echo -e "${YELLOW}Warning: Running as root. Consider using a regular user.${NC}"
fi

# -----------------------------------------
# 2) Update package list
# -----------------------------------------
echo ">> Updating package list..."
if command_exists apt-get; then
    sudo apt-get update -qq
    echo -e "${GREEN}   Package list updated.${NC}"
else
    echo -e "${YELLOW}   apt-get not found. Skipping package update.${NC}"
fi

# -----------------------------------------
# 3) Install build tools (required for native modules)
# -----------------------------------------
echo ""
echo ">> Installing build tools (required for native modules)..."

BUILD_TOOLS="build-essential python3 python3-pip make g++ cmake pkg-config"

if command_exists apt-get; then
    for tool in $BUILD_TOOLS; do
        if ! dpkg -l | grep -q "^ii  $tool "; then
            echo "   Installing $tool..."
            sudo apt-get install -y "$tool" >/dev/null 2>&1 || true
        fi
    done
    echo -e "${GREEN}   Build tools installed.${NC}"
else
    echo -e "${YELLOW}   apt-get not found. Please install build tools manually:${NC}"
    echo "   $BUILD_TOOLS"
fi

# -----------------------------------------
# 4) Node.js
# -----------------------------------------
echo ""
echo ">> Checking Node.js..."
if check_node_version; then
    echo -e "${GREEN}   Node.js OK -> $(node -v)${NC}"
else
    echo -e "${RED}   Node.js >= 18.0.0 is required but not found.${NC}"
    echo "   Installing Node.js 18.x..."
    
    if command_exists curl; then
        curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
        sudo apt-get install -y nodejs
    else
        echo -e "${RED}   curl not found. Please install Node.js manually from https://nodejs.org${NC}"
        exit 1
    fi
    
    if check_node_version; then
        echo -e "${GREEN}   Node.js installed -> $(node -v)${NC}"
    else
        echo -e "${RED}   Failed to install Node.js. Please install manually.${NC}"
        exit 1
    fi
fi

# -----------------------------------------
# 5) npm
# -----------------------------------------
echo ""
echo ">> Checking npm..."
if command_exists npm; then
    NPM_VERSION=$(npm -v | cut -d'.' -f1)
    if [ "$NPM_VERSION" -ge 8 ]; then
        echo -e "${GREEN}   npm OK -> $(npm -v)${NC}"
    else
        echo -e "${YELLOW}   npm version is $(npm -v), but >= 8.6.0 is recommended.${NC}"
        echo "   Updating npm..."
        sudo npm install -g npm@latest
        echo -e "${GREEN}   npm updated -> $(npm -v)${NC}"
    fi
else
    echo -e "${RED}   npm not found. This should not happen if Node.js is installed correctly.${NC}"
    exit 1
fi

# -----------------------------------------
# 6) TypeScript (tsc) - optional but recommended
# -----------------------------------------
echo ""
echo ">> Checking TypeScript (tsc)..."
if command_exists tsc; then
    echo -e "${GREEN}   TypeScript OK -> $(tsc -v)${NC}"
else
    echo "   TypeScript not found. Installing globally..."
    sudo npm install -g typescript
    if command_exists tsc; then
        echo -e "${GREEN}   TypeScript installed -> $(tsc -v)${NC}"
    else
        echo -e "${YELLOW}   Failed to install TypeScript globally. It's optional.${NC}"
    fi
fi

# -----------------------------------------
# 7) Check project files
# -----------------------------------------
echo ""
echo ">> Checking project files..."

if [ ! -f "package.json" ]; then
    echo -e "${RED}   package.json not found. Make sure you're in the project root directory.${NC}"
    exit 1
fi
echo -e "${GREEN}   package.json found.${NC}"

# -----------------------------------------
# 8) Install npm dependencies
# -----------------------------------------
echo ""
echo ">> Installing npm dependencies..."
if [ ! -d "node_modules" ]; then
    echo "   Running 'npm install'..."
    npm install
    echo -e "${GREEN}   Dependencies installed.${NC}"
else
    echo "   node_modules already exists."
    echo "   Running 'npm install' to ensure all dependencies are up to date..."
    npm install
    echo -e "${GREEN}   Dependencies updated.${NC}"
fi

# -----------------------------------------
# 9) Rebuild native modules
# -----------------------------------------
echo ""
echo ">> Rebuilding native modules (this may take a few minutes)..."
echo "   Rebuilding @koush/wrtc..."
npm rebuild @koush/wrtc || echo -e "${YELLOW}   Warning: @koush/wrtc rebuild had issues, but continuing...${NC}"

echo "   Rebuilding sqlite3..."
npm rebuild sqlite3 || echo -e "${YELLOW}   Warning: sqlite3 rebuild had issues, but continuing...${NC}"

echo -e "${GREEN}   Native modules rebuilt.${NC}"

# -----------------------------------------
# 10) Verify promised-sqlite3
# -----------------------------------------
echo ""
echo ">> Verifying promised-sqlite3..."
if [ -d "node_modules/promised-sqlite3" ]; then
    echo -e "${GREEN}   promised-sqlite3 OK.${NC}"
else
    echo "   promised-sqlite3 not found. Installing..."
    npm install promised-sqlite3 --save
    echo -e "${GREEN}   promised-sqlite3 installed.${NC}"
fi

# -----------------------------------------
# 11) Verify native modules exist
# -----------------------------------------
echo ""
echo ">> Verifying native modules..."
MISSING_MODULES=0

if [ -f "node_modules/@koush/wrtc/build/Release/wrtc.node" ]; then
    echo -e "${GREEN}   ✓ @koush/wrtc native module found${NC}"
else
    echo -e "${RED}   ✗ @koush/wrtc native module missing${NC}"
    MISSING_MODULES=1
fi

if [ -f "node_modules/sqlite3/build/Release/node_sqlite3.node" ]; then
    echo -e "${GREEN}   ✓ sqlite3 native module found${NC}"
else
    echo -e "${RED}   ✗ sqlite3 native module missing${NC}"
    MISSING_MODULES=1
fi

if [ $MISSING_MODULES -eq 1 ]; then
    echo ""
    echo -e "${YELLOW}   Some native modules are missing. Try running:${NC}"
    echo "   npm rebuild"
    echo ""
fi

# -----------------------------------------
# FINAL
# -----------------------------------------
echo ""
echo "======================================="
echo -e "${GREEN}  AnarchyHaxball setup complete!${NC}"
echo "======================================="
echo ""
echo "You can start the server with:"
echo "   npm start"
echo ""
echo "======================================="
echo "  DEPENDENCY STATUS"
echo "======================================="

# Summary
echo "  Node.js              : $(if check_node_version; then echo -e "${GREEN}✓ $(node -v)${NC}"; else echo -e "${RED}✗ Not Found${NC}"; fi)"
echo "  npm                  : $(if command_exists npm; then echo -e "${GREEN}✓ $(npm -v)${NC}"; else echo -e "${RED}✗ Not Found${NC}"; fi)"
echo "  TypeScript           : $(if command_exists tsc; then echo -e "${GREEN}✓ Installed${NC}"; else echo -e "${YELLOW}✗ Not Found (optional)${NC}"; fi)"
echo "  promised-sqlite3     : $(if [ -d "node_modules/promised-sqlite3" ]; then echo -e "${GREEN}✓ Installed${NC}"; else echo -e "${RED}✗ Not Found${NC}"; fi)"
echo "  @koush/wrtc          : $(if [ -f "node_modules/@koush/wrtc/build/Release/wrtc.node" ]; then echo -e "${GREEN}✓ Built${NC}"; else echo -e "${RED}✗ Not Built${NC}"; fi)"
echo "  sqlite3              : $(if [ -f "node_modules/sqlite3/build/Release/node_sqlite3.node" ]; then echo -e "${GREEN}✓ Built${NC}"; else echo -e "${RED}✗ Not Built${NC}"; fi)"

echo ""
echo "======================================="

