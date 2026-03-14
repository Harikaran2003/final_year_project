# Script to populate treatment costs for existing patients
# Run this from the Hospital-Readmission directory

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "  Populating Treatment Costs" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

# Navigate to the Django project directory
Set-Location "$PSScriptRoot\Hospital-Readmission"

Write-Host "Running management command..." -ForegroundColor Yellow
python manage.py populate_treatment_costs

Write-Host ""
Write-Host "========================================" -ForegroundColor Green
Write-Host "  Complete!" -ForegroundColor Green
Write-Host "========================================" -ForegroundColor Green
Write-Host ""
Write-Host "You can now refresh your admin dashboard to see revenue data." -ForegroundColor Cyan
Write-Host ""
