# Binds one Vabes lane to a Herdr pane and turns on board -> Herdr prompts (HERDR-2 pilot).
# Usage: enable-herdr-pilot.ps1 -Pane w1:p2 [-Lane "Cursor K"] [-Off]
# Backs up app\lanes.json first. -Off removes herdr.write (instant rollback, no restart needed).
param([string]$Pane, [string]$Lane = 'Cursor K', [switch]$Off)
$ErrorActionPreference = 'Stop'
$path = 'D:\project\vabes.app\app\lanes.json'
Copy-Item $path "$path.bak-herdr-$(Get-Date -f yyyyMMdd-HHmmss)"
$j = Get-Content $path -Raw -Encoding UTF8 | ConvertFrom-Json
if ($Off) {
  if ($j.PSObject.Properties['herdr']) { $j.PSObject.Properties.Remove('herdr') }
} else {
  if (-not $Pane) { Write-Host 'Pass -Pane (e.g. w1:p2) — the pane id shown in Herdr.' -ForegroundColor Red; exit 1 }
  $l = @($j.lanes | Where-Object { $_.lane -eq $Lane -and $_.dir -like 'D:\project\vabes.app\*' })
  if ($l.Count -ne 1) { Write-Host "Lane '$Lane' in vabes.app not found exactly once." -ForegroundColor Red; exit 1 }
  $l[0] | Add-Member -NotePropertyName herdr -NotePropertyValue ([pscustomobject]@{ pane = $Pane }) -Force
  $j | Add-Member -NotePropertyName herdr -NotePropertyValue ([pscustomobject]@{ write = $true }) -Force
}
$j | ConvertTo-Json -Depth 20 | Set-Content $path -Encoding UTF8
if ($Off) { Write-Host 'Herdr prompts OFF.' -ForegroundColor Yellow }
else { Write-Host "Lane '$Lane' bound to Herdr pane $Pane, prompts ON. Restart the board to load the binding." -ForegroundColor Green }
