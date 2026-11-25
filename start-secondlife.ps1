$root = $PSScriptRoot

$backend = Join-Path $root "backend"
$frontend = Join-Path $root "frontend"

if (-not (Get-NetTCPConnection -LocalPort 8001 -State Listen -ErrorAction SilentlyContinue)) {
    Start-Process powershell.exe -WorkingDirectory $backend -ArgumentList '-NoExit', '-Command', '.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8001 --reload'
} else {
    Write-Host "Port 8001 is already active." -ForegroundColor Cyan
}

if (-not (Get-NetTCPConnection -LocalPort 5173 -State Listen -ErrorAction SilentlyContinue)) {
    Start-Process powershell.exe -WorkingDirectory $frontend -ArgumentList '-NoExit', '-Command', '$env:VITE_API_URL="http://127.0.0.1:8001"; npm.cmd run dev -- --host 127.0.0.1 --port 5173 --strictPort'
} else {
    Write-Host "Port 5173 is already active." -ForegroundColor Cyan
}

Write-Host "SecondLife startup initiated." -ForegroundColor Green
Write-Host "Website: http://127.0.0.1:5173/"
Write-Host "Backend: http://127.0.0.1:8001/docs"
