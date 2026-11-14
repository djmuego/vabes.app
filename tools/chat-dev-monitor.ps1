# Chat module (W124 / W155) — ONE window: hidden board server + log tail here.
#
# Run from the repo (PowerShell, this window stays the only visible console):
#   powershell -NoProfile -ExecutionPolicy Bypass -File "D:\project\vabes.app\tools\chat-dev-monitor.ps1"
#
# Optional split still inside ONE Windows Terminal window (not N cmd popups):
#   wt -w 0 split-pane -V -- powershell -NoProfile -ExecutionPolicy Bypass -File "D:\project\vabes.app\tools\chat-dev-monitor.ps1"
#
# Follows launch\start-monitor.ps1 (hidden Node on 127.0.0.1:7090) and launch\tidy-pult.ps1
# (_ПУЛЬТ folder layout). Does not open Edge, companion, or extra consoles.
# Ctrl+C stops the tail only — the hidden monitor keeps running.
#
# Chat APIs (token from the board page, header x-loops-token):
#   GET  http://127.0.0.1:7090/api/chat?project=<key>&thread=architect|lane-N|task-id
#   GET  http://127.0.0.1:7090/api/chat/events?project=<key>&thread=...
#   POST http://127.0.0.1:7090/api/chat   JSON { project, thread, text, intent, stream? }
#
# Fake executor (no live CLI): set VABES_CHAT_FAKE=1 before this script starts a new monitor.

param([switch]$SkipTidy)

$ErrorActionPreference = 'Continue'
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding($false)
$root = Split-Path -Parent $PSScriptRoot
$mon = Join-Path $root 'app'
$tmp = Join-Path $root '.tmp'
New-Item -ItemType Directory -Force -Path $tmp | Out-Null
$srvLog = Join-Path $tmp 'loops-monitor-server.log'
if (-not (Test-Path -LiteralPath $srvLog)) { New-Item -ItemType File -Path $srvLog | Out-Null }

if (-not $SkipTidy) {
  try { & (Join-Path $root 'launch\tidy-pult.ps1') } catch { Write-Host "tidy-pult: $_" -ForegroundColor Yellow }
}

function Test-MonitorUp {
  try {
    $r = Invoke-RestMethod 'http://127.0.0.1:7090/api/status' -TimeoutSec 2 -UseBasicParsing
    return [bool]$r.version
  } catch { return $false }
}

if (-not (Test-MonitorUp)) {
  $node = $null
  foreach ($c in @(
      (Join-Path $root 'node\node.exe'),
      'D:\project\AI-Assistant-Luna\tools\node-v22.14.0-win-x64\node.exe',
      'D:\project\tools\node\node-v24.20.0-win-x64\node.exe'
    )) { if (-not $node -and (Test-Path $c)) { $node = $c } }
  if (-not $node) { $node = (Get-Command node -ErrorAction SilentlyContinue).Source }
  if (-not $node) {
    Write-Host 'Node not found. Install Node or start the board from launch\start-monitor.ps1.' -ForegroundColor Red
    exit 2
  }
  Write-Host "Starting hidden monitor: $node" -ForegroundColor Cyan
  Start-Process -FilePath $node -ArgumentList ('"' + (Join-Path $mon 'monitor.mjs') + '"') -WorkingDirectory $mon -WindowStyle Hidden
  $ver = $null
  for ($i = 0; $i -lt 40 -and -not $ver; $i++) {
    Start-Sleep -Milliseconds 500
    try { $ver = (Invoke-RestMethod 'http://127.0.0.1:7090/api/status' -TimeoutSec 3 -UseBasicParsing).version } catch {}
  }
  if (-not $ver) {
    Write-Host 'Monitor did not start. Server log tail:' -ForegroundColor Red
    Get-Content -LiteralPath $srvLog -Tail 15 -ErrorAction SilentlyContinue
    exit 2
  }
  Write-Host "Monitor v$ver  http://127.0.0.1:7090" -ForegroundColor Green
} else {
  Write-Host 'Monitor already on http://127.0.0.1:7090 — attaching log tail (no restart).' -ForegroundColor Green
}

Write-Host "Tailing $srvLog  (Ctrl+C = stop tail, hidden server stays up)" -ForegroundColor Cyan
Get-Content -LiteralPath $srvLog -Tail 40 -Wait
