# PowerShell Script to Install Essential Packages (Skip Compilation Issues)
# Run this in PowerShell with venv activated

Write-Host "Installing essential backend packages..." -ForegroundColor Cyan

# Core Django packages (no compilation needed)
pip install Django djangorestframework django-cors-headers whitenoise
pip install drf-yasg PyYAML
pip install psycopg2-binary

# Supabase - try without optional dependencies
pip install supabase --no-build-isolation

# If that fails, try installing without pyiceberg
pip install "supabase>=2.8,<3" --no-deps
pip install realtime supabase-functions storage3 supabase-auth postgrest
pip install httpx httpcore h2 hpack hyperframe
pip install pydantic typing-extensions websockets
pip install pyjwt cryptography

# ML packages (essential ones, skip catboost for now)
pip install pandas numpy scipy scikit-learn==1.6.1 joblib matplotlib

Write-Host "Essential packages installed!" -ForegroundColor Green
Write-Host "Note: catboost requires Visual C++ Build Tools" -ForegroundColor Yellow
Write-Host "You can install it later if needed for ML predictions" -ForegroundColor Yellow
