# Quick Script to Start Backend Server
# Run this if you're getting ERR_CONNECTION_REFUSED

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "Starting Backend Server" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

$backendPath = "C:\Users\HP\Downloads\AI-main\AI-main\Hospital-Readmission"

if (-Not (Test-Path "$backendPath\manage.py")) {
    Write-Host "❌ Backend not found at: $backendPath" -ForegroundColor Red
    exit 1
}

Set-Location $backendPath

# Activate virtual environment
if (Test-Path "venv\Scripts\Activate.ps1") {
    & ".\venv\Scripts\Activate.ps1"
    Write-Host "✓ Virtual environment activated" -ForegroundColor Green
} else {
    Write-Host "⚠ Virtual environment not found. Creating..." -ForegroundColor Yellow
    python -m venv venv
    & ".\venv\Scripts\Activate.ps1"
    Write-Host "✓ Virtual environment created and activated" -ForegroundColor Green
}

Write-Host ""
Write-Host "Starting Django development server..." -ForegroundColor Yellow
Write-Host "Backend will be available at: http://127.0.0.1:8000" -ForegroundColor Cyan
Write-Host ""
Write-Host "⚠️  Keep this window open!" -ForegroundColor Yellow
Write-Host "Press Ctrl+C to stop the server" -ForegroundColor White
Write-Host ""

# Start the server
python manage.py runserver
