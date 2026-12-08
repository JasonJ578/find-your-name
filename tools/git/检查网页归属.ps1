# Export page ownership check (manual / diagnostics)
# Rule: tonariyama and JasonJ578 may modify all pages; others may only modify
# pages whose latest commit author is themselves.
# Usage:
#   powershell -NoProfile -ExecutionPolicy Bypass -File tools\git\检查网页归属.ps1
#   powershell ... -File tools\git\检查网页归属.ps1 -Name someone -Base origin/main
param(
  [string]$Name,
  [string]$Base
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent (Split-Path -Parent (Split-Path -Parent $PSCommandPath))
Set-Location $root

if (-not $Name) { $Name = (git config user.name).Trim() }
if (-not $Name) { Write-Host 'X no user.name configured'; exit 1 }

if (-not $Base) {
  $Base = (git rev-parse --abbrev-ref --symbolic-full-name '@{u}' 2>$null)
  if (-not $Base) { $Base = 'origin/main' }
  $Base = $Base.Trim()
}

$changed = @(git -c core.quotePath=false diff --name-only "$Base..HEAD" 2>$null)
$html = @($changed | Where-Object { $_ -match '^missdream-studio/html/.*\.html$' })

if ($Name -in @('tonariyama', 'JasonJ578')) {
  Write-Host "OK: $Name may modify all exported pages ($($html.Count) in this push)"
  exit 0
}

$bad = @()
foreach ($f in $html) {
  $last = (git log -1 --format='%an' -- $f 2>$null)
  if ($last) { $last = $last.Trim() }
  if ($last -and $last -ne $Name) { $bad += "$f (last author: $last)" }
}

if ($bad.Count -gt 0) {
  Write-Host "X rejected: pages below were not last committed by $Name"
  $bad | ForEach-Object { Write-Host "  $_" }
  exit 1
}
Write-Host "OK: $Name only touched pages they last committed ($($html.Count) in this push)"
exit 0
