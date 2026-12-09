# Vabes night conveyor launcher: runs loop-main.ps1 and records start-up errors in logs\launcher.log (Vabes architect, 2026-12-06).
$ErrorActionPreference = 'Continue'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$logs = Join-Path $here 'logs'
New-Item -ItemType Directory -Force -Path $logs | Out-Null
$ll = Join-Path $logs 'launcher.log'
Add-Content -Path $ll -Value ("{0} launcher start PID {1} PS {2}" -f (Get-Date -Format s), $PID, $PSVersionTable.PSVersion)
try {
  & (Join-Path $here 'loop-main.ps1') @args
  Add-Content -Path $ll -Value ("{0} loop-main exited" -f (Get-Date -Format s))
} catch {
  Add-Content -Path $ll -Value ("{0} ERROR: {1}" -f (Get-Date -Format s), ($_ | Out-String))
}
