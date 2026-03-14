# PowerShell Script to Install All Backend Packages
# Run this script in PowerShell

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "Backend Package Installation Script" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

# Step 1: Navigate to backend directory
Write-Host "Step 1: Navigating to backend directory..." -ForegroundColor Yellow
$backendPath = "C:\Users\HP\Downloads\AI-main\AI-main\Hospital-Readmission"
if (Test-Path $backendPath) {
    Set-Location $backendPath
    Write-Host "✓ Directory found: $backendPath" -ForegroundColor Green
} else {
    Write-Host "✗ Directory not found: $backendPath" -ForegroundColor Red
    Write-Host "Please update the path in this script." -ForegroundColor Red
    exit 1
}

# Step 2: Check Python
Write-Host ""
Write-Host "Step 2: Checking Python installation..." -ForegroundColor Yellow
try {
    $pythonVersion = python --version 2>&1
    Write-Host "✓ $pythonVersion" -ForegroundColor Green
} catch {
    Write-Host "✗ Python not found! Please install Python 3.9+ from python.org" -ForegroundColor Red
    exit 1
}

# Step 3: Create virtual environment
Write-Host ""
Write-Host "Step 3: Creating virtual environment..." -ForegroundColor Yellow
if (-Not (Test-Path "venv")) {
    python -m venv venv
    Write-Host "✓ Virtual environment created" -ForegroundColor Green
} else {
    Write-Host "✓ Virtual environment already exists" -ForegroundColor Green
}

# Step 4: Activate virtual environment
Write-Host ""
Write-Host "Step 4: Activating virtual environment..." -ForegroundColor Yellow
try {
    & ".\venv\Scripts\Activate.ps1"
    Write-Host "✓ Virtual environment activated" -ForegroundColor Green
} catch {
    Write-Host "⚠ Execution policy might be restricted. Trying to fix..." -ForegroundColor Yellow
    Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope CurrentUser -Force
    & ".\venv\Scripts\Activate.ps1"
    Write-Host "✓ Virtual environment activated" -ForegroundColor Green
}

# Step 5: Upgrade pip
Write-Host ""
Write-Host "Step 5: Upgrading pip..." -ForegroundColor Yellow
python -m pip install --upgrade pip --quiet
Write-Host "✓ pip upgraded" -ForegroundColor Green

# Step 6: Install packages from requirements.txt
Write-Host ""
Write-Host "Step 6: Installing packages from requirements.txt..." -ForegroundColor Yellow
Write-Host "This may take a few minutes..." -ForegroundColor Cyan
pip install -r requirements.txt

if ($LASTEXITCODE -eq 0) {
    Write-Host "✓ All packages installed successfully!" -ForegroundColor Green
} else {
    Write-Host "⚠ Some packages may have failed. Check output above." -ForegroundColor Yellow
}

# Step 7: Verify installation
Write-Host ""
Write-Host "Step 7: Verifying installation..." -ForegroundColor Yellow
python -c "import django; print('✓ Django version:', django.get_version())" 2>&1
python -c "import rest_framework; print('✓ Django REST Framework installed')" 2>&1
python -c "import supabase; print('✓ Supabase client installed')" 2>&1
python -c "import pandas; print('✓ Pandas installed')" 2>&1

# Step 8: Check Django configuration
Write-Host ""
Write-Host "Step 8: Checking Django configuration..." -ForegroundColor Yellow
python manage.py check

Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "Installation Complete!" -ForegroundColor Green
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "To run the backend server:" -ForegroundColor Yellow
Write-Host "  python manage.py runserver" -ForegroundColor White
Write-Host ""
Write-Host "Backend will run on: http://127.0.0.1:8000" -ForegroundColor Cyan
Write-Host ""
