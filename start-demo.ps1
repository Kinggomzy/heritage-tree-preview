# Builds and seeds the local demo. Requires Docker Desktop and Node.js 22 or newer.
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot

function Invoke-Step([string]$Name, [scriptblock]$Command) {
  Write-Host "==> $Name"
  & $Command
  if ($LASTEXITCODE -ne 0) { throw "$Name failed." }
}

if (-not (Test-Path .env)) {
  # Random local secrets; .env is ignored by git.
  $text = Get-Content .env.example -Raw
  foreach ($key in 'PAYLOAD_SECRET', 'BETTER_AUTH_SECRET', 'GRAMPS_BROKER_KEY') {
    $bytes = New-Object byte[] 36
    [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
    $value = [Convert]::ToBase64String($bytes)
    $text = $text -replace "(?m)^$key=.*?(\r?)$", "$key=$value`$1"
  }
  [IO.File]::WriteAllText("$PSScriptRoot\.env", $text)
}

Invoke-Step 'Start services' { docker compose up -d --build --wait }
Invoke-Step 'Create the Gramps provisioning account' { node scripts/bootstrap-local-gramps-service.mjs }
Invoke-Step 'Reload the application' { docker compose up -d --wait platform }
Invoke-Step 'Create account tables' { docker compose exec -T platform pnpm auth:migrate }
Invoke-Step 'Seed website content' { docker compose exec -T platform pnpm cms:seed }
Invoke-Step 'Seed demo families' { docker compose exec -T platform pnpm demo:seed }
Write-Host ''
Write-Host 'Ready: http://localhost:3000/sign-in'
Write-Host 'Sign-in details: apps\platform\.cache\demo\login-details.md'
