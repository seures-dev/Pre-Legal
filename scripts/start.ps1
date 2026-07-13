Set-Location (Join-Path $PSScriptRoot "..")

docker compose up --build -d

Write-Output "Frontend: http://localhost:3000"
Write-Output "Backend:  http://localhost:8000/api/health"
