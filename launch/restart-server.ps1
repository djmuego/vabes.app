# vabes.app — перезапуск сервера табло без окон: restart gate when available, else exact monitor.mjs path only.
param([string]$RequestedBy, [string]$Reason)
$ErrorActionPreference = 'Continue'
function Set-RestartOriginEnv([string]$ParamBy, [string]$ParamReason, [string]$DefaultBy, [string]$DefaultReason) {
  $by = if ($ParamBy) { $ParamBy } elseif ($env:VABES_RESTART_BY) { $env:VABES_RESTART_BY } else { $DefaultBy }
  $reason = if ($ParamReason) { $ParamReason } elseif ($env:VABES_RESTART_REASON) { $env:VABES_RESTART_REASON } else { $DefaultReason }
  $script:RestartBy = $by
  $script:RestartReason = $reason
  $env:VABES_RESTART_BY = $by
  $env:VABES_RESTART_REASON = $reason
}
Set-RestartOriginEnv -ParamBy $RequestedBy -ParamReason $Reason -DefaultBy 'restart-server.ps1' -DefaultReason 'launch-script'
$root = Split-Path -Parent $PSScriptRoot
$mon = Join-Path $root 'app'
$tmp = Join-Path $root '.tmp'
New-Item -ItemType Directory -Force -Path $tmp | Out-Null
$log = Join-Path $tmp 'loops-monitor-start.log'
$monitorPath = Join-Path $mon 'monitor.mjs'
function L($m) { try { Add-Content -Path $log -Value ("$(Get-Date -Format s) restart-server: $m") -Encoding UTF8 } catch {} }

function Read-PageToken {
  $file = Join-Path $tmp 'loops-monitor-page.token'
  if (!(Test-Path -LiteralPath $file)) { return $null }
  return (Get-Content -LiteralPath $file -Raw -Encoding UTF8).Trim()
}

function Invoke-GateControl([string]$token, $body) {
  $json = $body | ConvertTo-Json -Compress
  return Invoke-RestMethod -Uri 'http://127.0.0.1:7090/api/control' -Method POST -TimeoutSec 30 `
    -Headers @{ 'content-type' = 'application/json'; 'x-loops-token' = $token; origin = 'http://127.0.0.1:7090' } `
    -Body $json
}

function Test-ProductMonitorProcess($proc) {
  return $proc.CommandLine -and ($proc.CommandLine -like "*$monitorPath*") -and ($proc.CommandLine -notlike '*AI-Assistant-Luna*')
}

function Get-ProductMonitorProcesses {
  @(Get-CimInstance Win32_Process -Filter "Name='node.exe'" -ErrorAction SilentlyContinue | Where-Object { Test-ProductMonitorProcess $_ })
}

function Start-MonitorServer([string]$nodeExe) {
  Start-Process -FilePath $nodeExe -ArgumentList ('"' + $monitorPath + '"') -WorkingDirectory $mon -WindowStyle Hidden
  $ver = $null
  for ($i = 0; $i -lt 40 -and -not $ver; $i++) {
    Start-Sleep -Milliseconds 500
    try { $ver = (Invoke-RestMethod 'http://127.0.0.1:7090/api/status' -TimeoutSec 3 -UseBasicParsing).version } catch {}
  }
  L "node=$nodeExe version=$ver"
  return $ver
}

function Invoke-LegacyProductRestart([string]$nodeExe) {
  $old = Get-ProductMonitorProcesses
  foreach ($p in $old) { Stop-Process -Id $p.ProcessId -Force -ErrorAction SilentlyContinue }
  if ($old.Count) { L "legacy: stopped $($old.Count) monitor process(es)"; Start-Sleep -Milliseconds 800 }
  Start-MonitorServer $nodeExe | Out-Null
}

$node = & (Join-Path $PSScriptRoot 'resolve-node.ps1') -Root $root -LogPath $log
$token = Read-PageToken
if (-not $token) {
  L 'no page token file; falling back to legacy product restart'
  Invoke-LegacyProductRestart $node
  exit 0
}

$grantId = $null
$gateReady = $false
for ($i = 0; $i -lt 240; $i++) {
  try {
    $out = @(Invoke-GateControl $token @{ action = 'restart-request'; reason = $script:RestartReason; by = $script:RestartBy })
    $first = $out | Select-Object -First 1
    if ($first.grantId) { $grantId = $first.grantId }
    if ($first.granted -eq $true) { $gateReady = $true; break }
  } catch {
    L "restart gate REST error: $_"
    break
  }
  Start-Sleep -Milliseconds 500
}

if (-not $gateReady -or -not $grantId) {
  L 'restart gate: no grant; falling back to legacy product restart'
  Invoke-LegacyProductRestart $node
  exit 0
}

try {
  $shut = @(Invoke-GateControl $token @{ action = 'shutdown'; grantId = $grantId })
  L "gate grantId=$grantId shutdown=$($shut | ConvertTo-Json -Compress)"
} catch {
  L "shutdown gate REST error: $_; falling back to legacy product restart"
  Invoke-LegacyProductRestart $node
  exit 0
}

$deadline = [DateTime]::UtcNow.AddSeconds(5)
while ([DateTime]::UtcNow -lt $deadline) {
  $alive = Get-ProductMonitorProcesses
  if ($alive.Count -eq 0) { break }
  Start-Sleep -Milliseconds 200
}

$old = Get-ProductMonitorProcesses
foreach ($p in $old) { Stop-Process -Id $p.ProcessId -Force -ErrorAction SilentlyContinue }
if ($old.Count) { L "force-stopped $($old.Count) leftover monitor process(es)"; Start-Sleep -Milliseconds 800 }

Start-MonitorServer $node | Out-Null