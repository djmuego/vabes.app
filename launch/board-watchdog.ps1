# Polls the local board and runs recover-monitor.ps1 when /api/status is unavailable.
param(
  [ValidateSet('Healthy', 'Down')][string]$TestStatus,
  [ValidateSet('Present', 'Absent')][string]$TestListener,
  [string]$TestNow,
  [int]$TestRecoverExitCode = 1,
  [switch]$TestSkipRecover
)

$ErrorActionPreference = 'Stop'
$root = [IO.Path]::GetFullPath((Split-Path -Parent $PSScriptRoot))
$tmp = Join-Path $root '.tmp'
$logPath = Join-Path $tmp 'board-watchdog.log'
$statePath = Join-Path $tmp 'board-watchdog-state.json'
$alertPath = Join-Path $tmp 'board-watchdog-alert.txt'
$recoverScript = Join-Path $PSScriptRoot 'recover-monitor.ps1'
$failWindowMinutes = 30
$failThreshold = 3
$probeFailThreshold = 3
$cooldownMinutes = 30

function ConvertFrom-BoardSocketTable([string]$text) {
  foreach ($line in ($text -split '\r?\n')) {
    if ($line -match '^\s*TCP\s+(?:127\.0\.0\.1|0\.0\.0\.0|\[::\]|\[::1\]):7090\s+(?:0\.0\.0\.0|\[::\]):0\s+\S+\s+(?<pid>[1-9]\d*)\s*$') {
      [int]$Matches.pid
    }
  }
}

function Get-BoardListenerIds {
  $netstat = Join-Path ([Environment]::SystemDirectory) 'netstat.exe'
  $info = [Diagnostics.ProcessStartInfo]::new($netstat, '-ano')
  $info.UseShellExecute = $false
  $info.CreateNoWindow = $true
  $info.WindowStyle = [Diagnostics.ProcessWindowStyle]::Hidden
  $info.RedirectStandardOutput = $true
  $table = [Diagnostics.Process]::Start($info)
  try {
    $read = $table.StandardOutput.ReadToEndAsync()
    if (!$table.WaitForExit(1500)) { $table.Kill(); return @() }
    if ($table.ExitCode -ne 0 -or !$read.Wait(250)) { return @() }
    @((ConvertFrom-BoardSocketTable ($read.GetAwaiter().GetResult()) | Select-Object -Unique))
  } finally { $table.Dispose() }
}

function Test-PortHasListener {
  if ($TestListener -eq 'Absent') { return $false }
  if ($TestListener -eq 'Present') { return $true }
  return @(Get-BoardListenerIds).Count -gt 0
}

function Get-WatchdogNow {
  if ($TestNow) { return [datetimeoffset]::Parse($TestNow).UtcDateTime }
  return [datetime]::UtcNow
}

function Write-WatchdogLog([string]$message) {
  try {
    if (!(Test-Path -LiteralPath $tmp -PathType Container)) { New-Item -ItemType Directory -Path $tmp -Force | Out-Null }
    $stamp = (Get-WatchdogNow).ToString('o')
    Add-Content -LiteralPath $logPath -Value "$stamp $message" -Encoding UTF8
  } catch {}
}

function Read-WatchdogState {
  if (!(Test-Path -LiteralPath $statePath)) { return @{ failures = @(); probeFailures = @(); cooldownUntil = $null } }
  try {
    $raw = Get-Content -LiteralPath $statePath -Raw -Encoding UTF8 | ConvertFrom-Json
    return @{
      failures = @($raw.failures | ForEach-Object { [string]$_ })
      probeFailures = @($raw.probeFailures | ForEach-Object { [string]$_ })
      cooldownUntil = if ($raw.cooldownUntil) { [string]$raw.cooldownUntil } else { $null }
    }
  } catch {
    return @{ failures = @(); probeFailures = @(); cooldownUntil = $null }
  }
}

function Save-WatchdogState($state) {
  $payload = @{
    failures = @($state.failures)
    probeFailures = @($state.probeFailures)
    cooldownUntil = $state.cooldownUntil
  }
  $json = $payload | ConvertTo-Json -Compress
  [IO.File]::WriteAllText($statePath, $json, [Text.UTF8Encoding]::new($false))
}

function Test-BoardHealthy {
  if ($TestStatus -eq 'Healthy') { return $true }
  if ($TestStatus -eq 'Down') { return $false }
  try {
    $status = Invoke-RestMethod 'http://127.0.0.1:7090/api/status' -TimeoutSec 5 -UseBasicParsing
    return ($status.version -is [string] -and $status.version -match '^\d+\.\d+\.\d+')
  } catch { return $false }
}

function Invoke-WatchdogRecover {
  if ($TestSkipRecover) { return $TestRecoverExitCode }
  & $recoverScript -RequestedBy 'board-watchdog' -Reason 'watchdog-recover'
  return $LASTEXITCODE
}

function Prune-Failures([string[]]$failures, [datetime]$now) {
  $cutoff = $now.AddMinutes(-$failWindowMinutes)
  @($failures | Where-Object {
    try { [datetimeoffset]::Parse($_).UtcDateTime -ge $cutoff } catch { $false }
  })
}

$now = Get-WatchdogNow
$state = Read-WatchdogState
if ($state.cooldownUntil) {
  try {
    $cooldownUntil = [datetimeoffset]::Parse($state.cooldownUntil).UtcDateTime
    if ($now -lt $cooldownUntil) {
      Write-WatchdogLog "cooldown active until $($cooldownUntil.ToString('o')); skipped probe"
      exit 0
    }
  } catch {}
  $state.cooldownUntil = $null
}

if (Test-BoardHealthy) {
  if ($state.failures.Count -gt 0 -or $state.probeFailures.Count -gt 0 -or $state.cooldownUntil) {
    $state.failures = @()
    $state.probeFailures = @()
    $state.cooldownUntil = $null
    Save-WatchdogState $state
    if (Test-Path -LiteralPath $alertPath) { Remove-Item -LiteralPath $alertPath -Force -ErrorAction SilentlyContinue }
  }
  Write-WatchdogLog 'probe ok; board answering'
  exit 0
}

$listenerPresent = Test-PortHasListener
Write-WatchdogLog $(if ($listenerPresent) { 'probe failed; listener present on 7090' } else { 'probe failed; no listener on 7090' })

$shouldRecover = $false
if (-not $listenerPresent) {
  $shouldRecover = $true
  $state.probeFailures = @()
} else {
  $state.probeFailures = @(Prune-Failures @($state.probeFailures) $now) + @($now.ToString('o'))
  if ($state.probeFailures.Count -ge $probeFailThreshold) {
    $shouldRecover = $true
    $state.probeFailures = @()
  } else {
    Save-WatchdogState $state
    Write-WatchdogLog "listener up; probe streak=$($state.probeFailures.Count)/$probeFailThreshold before recover"
    exit 0
  }
}

if (-not $shouldRecover) { exit 0 }

$exit = Invoke-WatchdogRecover
if ($exit -eq 0) {
  $state.failures = @()
  $state.cooldownUntil = $null
  Save-WatchdogState $state
  if (Test-Path -LiteralPath $alertPath) { Remove-Item -LiteralPath $alertPath -Force -ErrorAction SilentlyContinue }
  Write-WatchdogLog 'recover-monitor.ps1 succeeded'
  exit 0
}

$pruned = @(Prune-Failures @($state.failures) $now)
$state.failures = @($pruned + @($now.ToString('o')))
Write-WatchdogLog "recover-monitor.ps1 exit=$exit; failures=$($state.failures.Count)"

if ($state.failures.Count -ge $failThreshold) {
  $state.cooldownUntil = $now.AddMinutes($cooldownMinutes).ToString('o')
  Save-WatchdogState $state
  $text = @"
Vabes board watchdog paused after $failThreshold failed recoveries within $failWindowMinutes minutes.
Cooldown until $($state.cooldownUntil) (UTC).
Check .tmp\board-watchdog.log and launch\recover-monitor.ps1 manually if needed.
"@
  [IO.File]::WriteAllText($alertPath, $text.Trim(), [Text.UTF8Encoding]::new($false))
  Write-WatchdogLog 'cooldown started; alert written'
  exit 0
}

Save-WatchdogState $state
exit 0