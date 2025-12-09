# AnarchyHaxball DEV setup & check script
# Ejecutar desde la carpeta raíz del proyecto (donde está package.json)

$ErrorActionPreference = "Stop"

Write-Host "======================================="
Write-Host "  AnarchyHaxball - Verificación entorno DEV"
Write-Host "======================================="
Write-Host ""

function Test-Command {
    param(
        [Parameter(Mandatory = $true)]
        [string]$Name
    )
    try {
        Get-Command $Name -ErrorAction Stop | Out-Null
        return $true
    }
    catch {
        return $false
    }
}

# -----------------------------------------
# 1) Node.js
# -----------------------------------------
Write-Host ">> Chequeando Node.js..."
if (-not (Test-Command "node")) {
    Write-Error "Node.js NO está instalado. Instalalo desde https://nodejs.org y volvé a correr el script."
    exit 1
} else {
    Write-Host "   Node.js OK -> $(node -v)"
}

# -----------------------------------------
# 2) npm
# -----------------------------------------
Write-Host "`n>> Chequeando npm..."
if (-not (Test-Command "npm")) {
    Write-Error "npm no está disponible aunque Node está instalado. Revisá PATH."
    exit 1
} else {
    Write-Host "   npm OK -> $(npm -v)"
}

# -----------------------------------------
# 3) TypeScript (tsc)
# -----------------------------------------
Write-Host "`n>> Chequeando TypeScript (tsc)..."
if (-not (Test-Command "tsc")) {
    Write-Host "   TypeScript no encontrado. Instalando globalmente..."
    npm install -g typescript
    if (-not (Test-Command "tsc")) {
        Write-Error "   Falló la instalación de TypeScript."
        exit 1
    }
}
Write-Host "   TypeScript OK -> $(tsc -v)"

# -----------------------------------------
# 4) ts-node
# -----------------------------------------
Write-Host "`n>> Chequeando ts-node..."
if (-not (Test-Command "ts-node")) {
    Write-Host "   ts-node no encontrado. Instalando globalmente..."
    npm install -g ts-node
    if (-not (Test-Command "ts-node")) {
        Write-Error "   Falló la instalación de ts-node."
        exit 1
    }
}
Write-Host "   ts-node OK -> $(ts-node -v)"

# -----------------------------------------
# 5) yarn (opcional)
# -----------------------------------------
Write-Host "`n>> Chequeando yarn (opcional)..."
if (-not (Test-Command "yarn")) {
    Write-Host "   yarn no encontrado. Instalando globalmente (opcional)..."
    try {
        npm install -g yarn
        if (Test-Command "yarn") {
            Write-Host "   yarn instalado -> $(yarn -v)"
        } else {
            Write-Warning "   No se pudo usar yarn después de instalar. Podés usar npm sin problemas."
        }
    }
    catch {
        Write-Warning "   No se pudo instalar yarn globalmente. No es obligatorio."
    }
} else {
    Write-Host "   yarn OK -> $(yarn -v)"
}

# -----------------------------------------
# 6) Proyecto (package.json, node_modules)
# -----------------------------------------
Write-Host "`n>> Chequeando proyecto AnarchyHaxball..."

if (-not (Test-Path "package.json")) {
    Write-Error "   No se encontró package.json. Asegurate de estar en la raíz del proyecto."
    exit 1
}

Write-Host "   package.json encontrado."

if (-not (Test-Path "node_modules")) {
    Write-Host "   node_modules NO existe. Ejecutando 'npm install'..."
    npm install
} else {
    Write-Host "   node_modules ya existe."
}

# -----------------------------------------
# 7) promised-sqlite3 (la DB correcta del proyecto)
# -----------------------------------------
Write-Host "`n>> Chequeando dependencia promised-sqlite3..."

$hasPromised = $false

if (Test-Path "node_modules\promised-sqlite3") {
    $hasPromised = $true
} else {
    try {
        $listOutput = npm list promised-sqlite3 --depth=0 2>$null
        if ($listOutput -match "promised-sqlite3@") {
            $hasPromised = $true
        }
    } catch {}
}

if (-not $hasPromised) {
    Write-Host "   promised-sqlite3 no encontrado. Instalando..."

    $prevErrorAction = $ErrorActionPreference
    $ErrorActionPreference = "Continue"

    npm install promised-sqlite3 --save

    $ErrorActionPreference = $prevErrorAction

    if ($LASTEXITCODE -ne 0) {
        Write-Error "   Falló 'npm install promised-sqlite3'. Revisá el log de npm."
        exit 1
    }

    Write-Host "   promised-sqlite3 instalado correctamente."
} else {
    Write-Host "   promised-sqlite3 OK."
}

# -----------------------------------------
# 8) sqlite3 CLI (opcional)
# -----------------------------------------
Write-Host "`n>> Chequeando sqlite3 CLI (opcional)..."

if (Test-Command "sqlite3") {
    Write-Host "   sqlite3 CLI OK -> $(sqlite3 --version)"
} else {
    Write-Warning "   sqlite3 CLI no encontrado. No es obligatorio para AnarchyHaxball."
}

# -----------------------------------------
# FINAL
# -----------------------------------------
Write-Host "`n======================================="
Write-Host "  Entorno DEV AnarchyHaxball verificado."
Write-Host "======================================="
Write-Host ""
Write-Host "Podés probar levantar el server con:"
Write-Host "   npm start"
Write-Host "   o"
Write-Host "   npx ts-node src/index.ts"
Write-Host ""

# -----------------------------------------
# DEPENDENCIES SUMMARY
# -----------------------------------------
Write-Host "`n======================================="
Write-Host "  ESTADO DE DEPENDENCIAS"
Write-Host "======================================="

$dependencies = @(
    @{Name = "Node.js"; Status = if (Test-Command "node") { "✓ Installed" } else { "✗ Not Found" } },
    @{Name = "npm"; Status = if (Test-Command "npm") { "✓ Installed" } else { "✗ Not Found" } },
    @{Name = "TypeScript (tsc)"; Status = if (Test-Command "tsc") { "✓ Installed" } else { "✗ Not Found" } },
    @{Name = "ts-node"; Status = if (Test-Command "ts-node") { "✓ Installed" } else { "✗ Not Found" } },
    @{Name = "yarn"; Status = if (Test-Command "yarn") { "✓ Installed" } else { "✗ Not Found" } },
    @{Name = "sqlite3 CLI"; Status = if (Test-Command "sqlite3") { "✓ Installed" } else { "✗ Not Found" } },
    @{Name = "promised-sqlite3"; Status = if (Test-Path "node_modules\promised-sqlite3") { "✓ Installed" } else { "✗ Not Found" } },
    @{Name = "package.json"; Status = if (Test-Path "package.json") { "✓ Found" } else { "✗ Not Found" } },
    @{Name = "node_modules"; Status = if (Test-Path "node_modules") { "✓ Found" } else { "✗ Not Found" } }
)

$dependencies | ForEach-Object {
    Write-Host "  $($_.Name.PadRight(25)) : $($_.Status)"
}

Write-Host "`n======================================="
