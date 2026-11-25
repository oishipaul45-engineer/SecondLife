$ErrorActionPreference = "Stop"

$root = $PSScriptRoot
$backend = Join-Path $root "backend"
$frontend = Join-Path $root "frontend"
$python = Join-Path $backend ".venv\Scripts\python.exe"

Push-Location $backend

try {
    $expectedJson = & $python -c "import json; from app.main import app; print(json.dumps(list(app.openapi()['paths'])))"

    if ($LASTEXITCODE -ne 0) {
        throw "Backend source validation failed."
    }

    $expected = $expectedJson | ConvertFrom-Json
}
finally {
    Pop-Location
}

if (-not (Get-NetTCPConnection -LocalPort 8001 -State Listen -ErrorAction SilentlyContinue)) {

    Start-Process powershell.exe `
        -WorkingDirectory $backend `
        -ArgumentList '-NoExit', '-Command', '.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8001 --reload --reload-dir app'

} else {
    Write-Host "Checking existing backend..." -ForegroundColor Cyan
}

$live = $null

for ($i = 0; $i -lt 30; $i++) {
    try {
        $live = Invoke-RestMethod `
            http://127.0.0.1:8001/openapi.json `
            -TimeoutSec 2

        break
    }
    catch {
        Start-Sleep -Seconds 1
    }
}

if (-not $live) {
    throw "Backend failed to start. Check the backend terminal."
}

$livePaths = $live.paths.PSObject.Properties.Name

$missing = @(
    $expected | Where-Object {
        $_ -notin $livePaths
    }
)

if ($missing.Count -gt 0) {
    Write-Host "OUTDATED BACKEND DETECTED" -ForegroundColor Red
    $missing | ForEach-Object {
        Write-Host "Missing route: $_" -ForegroundColor Yellow
    }

    throw "Stop the old backend before restarting SecondLife."
}

Write-Host "Backend routes verified." -ForegroundColor Green

if (-not (Get-NetTCPConnection -LocalPort 5173 -State Listen -ErrorAction SilentlyContinue)) {

    Start-Process powershell.exe `
        -WorkingDirectory $frontend `
        -ArgumentList '-NoExit', '-Command', '$env:VITE_API_URL="http://127.0.0.1:8001"; npm.cmd run dev -- --host 127.0.0.1 --port 5173 --strictPort'
}

$frontendReady = $false

for ($i = 0; $i -lt 30; $i++) {
    try {
        $response = Invoke-WebRequest `
            http://127.0.0.1:5173/ `
            -UseBasicParsing `
            -TimeoutSec 2

        if ($response.StatusCode -eq 200) {
            $frontendReady = $true
            break
        }
    }
    catch {
        Start-Sleep -Seconds 1
    }
}

if (-not $frontendReady) {
    throw "Frontend failed to start. Check the Vite terminal."
}

Write-Host ""
Write-Host "SECONDLIFE IS READY" -ForegroundColor Green
Write-Host "Frontend verified: http://127.0.0.1:5173/"
Write-Host "Backend verified: http://127.0.0.1:8001/docs"
