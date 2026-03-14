# Comprehensive Verification and Start Script
# This script verifies everything is ready and starts the servers

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "Hospital Readmission Tracker" -ForegroundColor Cyan
Write-Host "Complete System Verification & Start" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

$projectRoot = "C:\Users\HP\Downloads\AI-main\AI-main"
$backendPath = "$projectRoot\Hospital-Readmission"
$frontendPath = "$projectRoot\Hospitalfrontend"

# ============================================
# STEP 1: Verify Project Structure
# ============================================
Write-Host "Step 1: Verifying Project Structure..." -ForegroundColor Yellow

$errors = @()

if (-Not (Test-Path $projectRoot)) {
    Write-Host "✗ Project root not found: $projectRoot" -ForegroundColor Red
    $errors += "Project root missing"
} else {
    Write-Host "✓ Project root found" -ForegroundColor Green
}

if (-Not (Test-Path "$backendPath\manage.py")) {
    Write-Host "✗ Backend not found" -ForegroundColor Red
    $errors += "Backend missing"
} else {
    Write-Host "✓ Backend found" -ForegroundColor Green
}

if (-Not (Test-Path "$frontendPath\package.json")) {
    Write-Host "✗ Frontend not found" -ForegroundColor Red
    $errors += "Frontend missing"
} else {
    Write-Host "✓ Frontend found" -ForegroundColor Green
}

if ($errors.Count -gt 0) {
    Write-Host ""
    Write-Host "❌ Errors found. Please fix before continuing." -ForegroundColor Red
    exit 1
}

Write-Host ""

# ============================================
# STEP 2: Verify Backend Setup
# ============================================
Write-Host "Step 2: Verifying Backend Setup..." -ForegroundColor Yellow

Set-Location $backendPath

# Check virtual environment
if (-Not (Test-Path "venv\Scripts\Activate.ps1")) {
    Write-Host "⚠ Virtual environment not found. Creating..." -ForegroundColor Yellow
    python -m venv venv
    Write-Host "✓ Virtual environment created" -ForegroundColor Green
}

# Activate virtual environment
& ".\venv\Scripts\Activate.ps1"

# Check Python packages
Write-Host "Checking Python packages..." -ForegroundColor Cyan
$packages = @("django", "supabase", "pandas", "numpy", "joblib")
$missingPackages = @()

foreach ($pkg in $packages) {
    $result = python -c "import $pkg" 2>&1
    if ($LASTEXITCODE -ne 0) {
        $missingPackages += $pkg
        Write-Host "  ✗ $pkg not installed" -ForegroundColor Red
    } else {
        Write-Host "  ✓ $pkg installed" -ForegroundColor Green
    }
}

if ($missingPackages.Count -gt 0) {
    Write-Host ""
    Write-Host "⚠ Missing packages detected. Installing..." -ForegroundColor Yellow
    pip install -r requirements.txt --quiet
    Write-Host "✓ Packages installed" -ForegroundColor Green
}

# Test Django
Write-Host "Testing Django configuration..." -ForegroundColor Cyan
$djangoCheck = python manage.py check 2>&1
if ($LASTEXITCODE -eq 0) {
    Write-Host "✓ Django check passed" -ForegroundColor Green
} else {
    Write-Host "✗ Django check failed:" -ForegroundColor Red
    Write-Host $djangoCheck -ForegroundColor Red
    exit 1
}

Write-Host ""

# ============================================
# STEP 3: Verify Frontend Setup
# ============================================
Write-Host "Step 3: Verifying Frontend Setup..." -ForegroundColor Yellow

Set-Location $frontendPath

# Check node_modules
if (-Not (Test-Path "node_modules")) {
    Write-Host "⚠ node_modules not found. Installing..." -ForegroundColor Yellow
    npm install
    Write-Host "✓ Dependencies installed" -ForegroundColor Green
} else {
    Write-Host "✓ Frontend dependencies found" -ForegroundColor Green
}

Write-Host ""

# ============================================
# STEP 4: Check Backend Server Status
# ============================================
Write-Host "Step 4: Checking Backend Server..." -ForegroundColor Yellow

try {
    $response = Invoke-WebRequest -Uri "http://127.0.0.1:8000/api/healthz" -TimeoutSec 2 -ErrorAction Stop
    if ($response.Content -eq "ok") {
        Write-Host "✓ Backend server is already running" -ForegroundColor Green
        $backendRunning = $true
    }
} catch {
    Write-Host "⚠ Backend server is not running" -ForegroundColor Yellow
    $backendRunning = $false
}

Write-Host ""

# ============================================
# STEP 5: Start Servers
# ============================================
Write-Host "Step 5: Starting Servers..." -ForegroundColor Yellow
Write-Host ""

if (-Not $backendRunning) {
    Write-Host "Starting Backend Server..." -ForegroundColor Green
    Set-Location $backendPath
    & ".\venv\Scripts\Activate.ps1"
    Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$backendPath'; .\venv\Scripts\Activate.ps1; Write-Host '🚀 Backend Server (Port 8000)' -ForegroundColor Green; Write-Host 'API: http://127.0.0.1:8000/api' -ForegroundColor Cyan; Write-Host ''; python manage.py runserver"
    Write-Host "✓ Backend server starting..." -ForegroundColor Green
    Start-Sleep -Seconds 3
} else {
    Write-Host "✓ Backend server already running" -ForegroundColor Green
}

Write-Host "Starting Frontend Server..." -ForegroundColor Green
Set-Location $frontendPath
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$frontendPath'; Write-Host '🚀 Frontend Server (Port 5173)' -ForegroundColor Green; Write-Host 'URL: http://localhost:5173' -ForegroundColor Cyan; Write-Host ''; npm run dev"

Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "✅ Servers Starting!" -ForegroundColor Green
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "Backend:" -ForegroundColor White
Write-Host "  http://127.0.0.1:8000/api" -ForegroundColor Cyan
Write-Host ""
Write-Host "Frontend:" -ForegroundColor White
Write-Host "  http://localhost:5173" -ForegroundColor Cyan
Write-Host ""
Write-Host "Admin Login:" -ForegroundColor White
Write-Host "  Email: admin2026@gmail.com" -ForegroundColor Cyan
Write-Host "  Password: admin@123" -ForegroundColor Cyan
Write-Host ""
Write-Host "Wait 5-10 seconds for servers to start, then:" -ForegroundColor Yellow
Write-Host "  1. Open: http://localhost:5173" -ForegroundColor White
Write-Host "  2. Login as admin" -ForegroundColor White
Write-Host "  3. Test the system!" -ForegroundColor White
Write-Host ""
