# PowerShell Script to Start Both Backend and Frontend
# Run this script to start the entire project

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "Hospital Readmission Tracker" -ForegroundColor Cyan
Write-Host "Starting Backend and Frontend" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

# Check if we're in the right directory
$projectRoot = "C:\Users\HP\Downloads\AI-main\AI-main"
if (-Not (Test-Path $projectRoot)) {
    Write-Host "❌ Project directory not found: $projectRoot" -ForegroundColor Red
    Write-Host "Please update the path in this script." -ForegroundColor Yellow
    exit 1
}

Set-Location $projectRoot

# Check Backend
Write-Host "Checking Backend..." -ForegroundColor Yellow
$backendPath = "$projectRoot\Hospital-Readmission"
if (Test-Path "$backendPath\manage.py") {
    Write-Host "✓ Backend found" -ForegroundColor Green
} else {
    Write-Host "✗ Backend not found" -ForegroundColor Red
    exit 1
}

# Check Frontend
Write-Host "Checking Frontend..." -ForegroundColor Yellow
$frontendPath = "$projectRoot\Hospitalfrontend"
if (Test-Path "$frontendPath\package.json") {
    Write-Host "✓ Frontend found" -ForegroundColor Green
} else {
    Write-Host "✗ Frontend not found" -ForegroundColor Red
    exit 1
}

Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "Starting Servers..." -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "⚠️  IMPORTANT: This will open 2 PowerShell windows" -ForegroundColor Yellow
Write-Host "   - One for Backend (port 8000)" -ForegroundColor White
Write-Host "   - One for Frontend (port 5173)" -ForegroundColor White
Write-Host ""
Write-Host "Press any key to continue or Ctrl+C to cancel..." -ForegroundColor Yellow
$null = $Host.UI.RawUI.ReadKey("NoEcho,IncludeKeyDown")

# Start Backend in new window
Write-Host ""
Write-Host "Starting Backend..." -ForegroundColor Green
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$backendPath'; .\venv\Scripts\Activate.ps1; Write-Host '🚀 Backend Server Starting...' -ForegroundColor Green; python manage.py runserver"

# Wait a moment
Start-Sleep -Seconds 2

# Start Frontend in new window
Write-Host "Starting Frontend..." -ForegroundColor Green
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$frontendPath'; Write-Host '🚀 Frontend Server Starting...' -ForegroundColor Green; npm run dev"

Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "✅ Servers Starting!" -ForegroundColor Green
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "Backend will be available at:" -ForegroundColor White
Write-Host "  http://127.0.0.1:8000" -ForegroundColor Cyan
Write-Host ""
Write-Host "Frontend will be available at:" -ForegroundColor White
Write-Host "  http://localhost:5173" -ForegroundColor Cyan
Write-Host ""
Write-Host "Admin Login:" -ForegroundColor White
Write-Host "  Email: admin2026@gmail.com" -ForegroundColor Cyan
Write-Host "  Password: admin@123" -ForegroundColor Cyan
Write-Host ""
Write-Host "Check the PowerShell windows for server status." -ForegroundColor Yellow
Write-Host ""
