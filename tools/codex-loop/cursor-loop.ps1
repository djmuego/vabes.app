# Luna night loop: runs the Cursor CLI agent one unit of work at a time, forever, until STOP.
# Stop: create a file named STOP next to this script (or press Ctrl+C).
# Logs: .\logs\<date>\iteration-<n>.log and .\logs\loop.log
param([switch]$DryRun)
$ErrorActionPreference = 'Stop'
# Consume the launch mode here so provider children never inherit it.
$runOnce = $env:VABES_LOOP_ONCE -eq '1'
$env:VABES_LOOP_ONCE = $null
$here   = Split-Path -Parent $MyInvocation.MyCommand.Path
$cfg    = Get-Content (Join-Path $here 'config.json') -Raw | ConvertFrom-Json
$prompt = Join-Path $here 'lane-c-prompt.md'   # architect 31.10 (was night-brief-28.md)
$stop   = Join-Path $here 'STOP'
$logDir = Join-Path $here ('logs\' + (Get-Date -Format 'yyyy-MM-dd'))
New-Item -ItemType Directory -Force -Path $logDir | Out-Null
$loopLog = Join-Path $here 'logs\loop.log'
function Log($m) { $line = "$(Get-Date -Format 's') $m"; Add-Content -Path $loopLog -Value $line; Write-Host $line }

function Invoke-LoopRevive() {
  $wakePath = Join-Path $here 'wake.json'
  if (-not (Test-Path $wakePath)) { return }
  try { $wake = Get-Content $wakePath -Raw | ConvertFrom-Json } catch { return }
  if (-not $wake.node -or -not (Test-Path $wake.node)) { return }
  if (-not $wake.siblings) { return }
  $reviver = Join-Path $cfg.workdir 'tools\lib\loop-revive.mjs'
  if (-not (Test-Path $reviver)) { return }
  $argList = [System.Collections.Generic.List[string]]::new()
  [void]$argList.Add($reviver)
  [void]$argList.Add('--self'); [void]$argList.Add((Split-Path -Leaf $here))
  foreach ($s in @($wake.siblings)) {
    if (-not $s) { continue }
    [void]$argList.Add('--sibling'); [void]$argList.Add((Join-Path $cfg.workdir $s))
  }
  try {
    $psi = New-Object System.Diagnostics.ProcessStartInfo
    $psi.FileName = $wake.node
    $psi.UseShellExecute = $false; $psi.CreateNoWindow = $true; $psi.RedirectStandardOutput = $true
    if ($psi.PSObject.Properties.Name -contains 'ArgumentList' -and $psi.ArgumentList -ne $null) {
      foreach ($a in $argList) { [void]$psi.ArgumentList.Add($a) }
    } else {
      $psi.Arguments = ($argList | ForEach-Object { '"' + ($_ -replace '"', '\"') + '"' }) -join ' '
    }
    $p = [System.Diagnostics.Process]::Start($psi)
    $out = $p.StandardOutput.ReadToEnd().Trim()
    [void]$p.WaitForExit(60000)
    foreach ($line in @($out -split "`n")) { if ($line) { Log $line } }
  } catch {}
}

function Invoke-LoopClassify([string]$logPath) {
  $wakePath = Join-Path $here 'wake.json'
  if (-not (Test-Path $wakePath)) { return $null }
  try { $wake = Get-Content $wakePath -Raw | ConvertFrom-Json } catch { return $null }
  if (-not $wake.node -or -not (Test-Path $wake.node)) { return $null }
  $classifier = Join-Path $cfg.workdir 'tools\lib\loop-classify.mjs'
  if (-not (Test-Path $classifier)) { return $null }
  try {
    $psi = New-Object System.Diagnostics.ProcessStartInfo
    $psi.FileName = $wake.node
    $psi.Arguments = "`"$classifier`" `"$logPath`""
    $psi.RedirectStandardOutput = $true; $psi.UseShellExecute = $false; $psi.CreateNoWindow = $true
    $p = [System.Diagnostics.Process]::Start($psi)
    $out = $p.StandardOutput.ReadToEnd()
    [void]$p.WaitForExit(60000)
    if ($p.ExitCode -eq 0) { return $out.Trim() }
  } catch {}
  return $null
}

function Wait-Loop([int]$minutes) {
  $wakePath = Join-Path $here 'wake.json'
  if (-not (Test-Path $wakePath)) { Start-Sleep -Seconds ($minutes * 60); return 0 }
  try { $wake = Get-Content $wakePath -Raw | ConvertFrom-Json } catch { Start-Sleep -Seconds ($minutes * 60); return 0 }
  if (-not $wake.node -or -not (Test-Path $wake.node)) { Start-Sleep -Seconds ($minutes * 60); return 0 }
  $helper = Join-Path $cfg.workdir 'tools\lib\loop-wait.mjs'
  if (-not (Test-Path $helper)) { Start-Sleep -Seconds ($minutes * 60); return 0 }
  $argList = [System.Collections.Generic.List[string]]::new()
  [void]$argList.Add($helper)
  [void]$argList.Add('--minutes'); [void]$argList.Add([string]$minutes)
  [void]$argList.Add('--stop'); [void]$argList.Add($stop)
  foreach ($w in @($wake.watch)) {
    if (-not $w) { continue }
    [void]$argList.Add('--watch'); [void]$argList.Add((Join-Path $cfg.workdir $w))
  }
  if ($wake.board -and $wake.boardPattern) {
    [void]$argList.Add('--board'); [void]$argList.Add((Join-Path $cfg.workdir $wake.board))
    [void]$argList.Add('--board-pattern'); [void]$argList.Add([string]$wake.boardPattern)
  }
  if ($wake.reviveEveryMinutes -and $wake.siblings) {
    [void]$argList.Add('--revive-every'); [void]$argList.Add([string]$wake.reviveEveryMinutes)
    [void]$argList.Add('--self'); [void]$argList.Add((Split-Path -Leaf $here))
    foreach ($s in @($wake.siblings)) {
      if (-not $s) { continue }
      [void]$argList.Add('--sibling'); [void]$argList.Add((Join-Path $cfg.workdir $s))
    }
  }
  try {
    $psi = New-Object System.Diagnostics.ProcessStartInfo
    $psi.FileName = $wake.node
    $psi.UseShellExecute = $false; $psi.CreateNoWindow = $true; $psi.RedirectStandardOutput = $true
    if ($psi.PSObject.Properties.Name -contains 'ArgumentList' -and $psi.ArgumentList -ne $null) {
      foreach ($a in $argList) { [void]$psi.ArgumentList.Add($a) }
    } else {
      $psi.Arguments = ($argList | ForEach-Object { '"' + ($_ -replace '"', '\"') + '"' }) -join ' '
    }
    $p = [System.Diagnostics.Process]::Start($psi)
    $wakeLine = $p.StandardOutput.ReadToEnd().Trim()
  [void]$p.WaitForExit([Math]::Min([int]($minutes * 70 * 1000), 2147483647))
    $code = $(if ($p.HasExited) { $p.ExitCode } else { 0 })
    if ($code -in 10,11 -and $wakeLine) { Log "woke after $minutes min: $wakeLine" }
    if ($code -notin 0,10,11,12) { Start-Sleep -Seconds ($minutes * 60); return 0 }
    return $code
  } catch {
    Start-Sleep -Seconds ($minutes * 60)
    return 0
  }
}

# keep Windows awake while the loop runs (released when the script exits)
Add-Type -Namespace W -Name P -MemberDefinition '[DllImport("kernel32.dll")] public static extern uint SetThreadExecutionState(uint f);'
[W.P]::SetThreadExecutionState([Convert]::ToUInt32("80000001",16)) | Out-Null   # ES_CONTINUOUS | ES_SYSTEM_REQUIRED

# single instance: refuse to start if another loop is alive
$pidFile = Join-Path $here 'loop.pid'
if (Test-Path $pidFile) {
  $old = [int](Get-Content $pidFile -Raw)
  $alive = $null
  if ($old -ne $PID) {
    $p0 = Get-Process -Id $old -ErrorAction SilentlyContinue
    if ($p0 -and $p0.ProcessName -match '^(powershell|pwsh)$') {
      $alive = $p0
      try { $c = Get-CimInstance Win32_Process -Filter "ProcessId=$old" -ErrorAction Stop; if ($c.CommandLine -and $c.CommandLine -notlike '*cursor-loop*.ps1*') { $alive = $null } } catch {}
    }
  }
  if ($alive) { Log "another loop is already running (PID $old) - exiting."; exit 3 }
  if ($old -ne $PID) { Log "stale loop.pid ($old, not a loop - e.g. after a reboot) - taking over." }
}
Set-Content -Path $pidFile -Value $PID

$cmd = (Get-Command $cfg.command -ErrorAction SilentlyContinue)
if (-not $cmd) { Log "ERROR: '$($cfg.command)' not found. Install and log in to the Cursor CLI first."; exit 2 }

$fails = 0; $netFails = 0; $providerWaits = 0; $failRounds = 0; $useStrongNext = $false
for ($i = 1; $i -le $cfg.maxIterations; $i++) {
  if (Test-Path $stop) { Log "STOP file found - exiting."; break }
  Invoke-LoopRevive
  try { $cfg = Get-Content (Join-Path $here 'config.json') -Raw | ConvertFrom-Json } catch { Log 'config.json unreadable - keeping the previous settings' }   # 31.10: re-read config every iteration (caps/flags apply without a restart)
  # Usage guard (owner 31.10): the Codex app monitor that refreshed usage-guard.json is gone. A FRESH file (< 35 min)
  # still stops the loop at 22 pp/day or 85 % weekly; a missing/stale file no longer stops it - the daily iteration cap
  # (dailyMaxIterations) is the budget then. A hard weekly stop stays: weekly-used >= 85 in the file always stops.
  $guardPath = [string]$cfg.usageGuardFile
  if ($guardPath -and (Test-Path -LiteralPath $guardPath)) {
    try {
      $guard = Get-Content -LiteralPath $guardPath -Raw | ConvertFrom-Json
      $ageMinutes = ([datetime]::UtcNow - ([datetime]$guard.observedAtUtc).ToUniversalTime()).TotalMinutes
      $spent = [double]$guard.currentUsedPercent - [double]$guard.baselineUsedPercent
      if ([double]$guard.currentUsedPercent -ge 85) { Log "usage guard: weekly-used $($guard.currentUsedPercent)% >= 85 - exiting."; break }
      if ($ageMinutes -ge 0 -and $ageMinutes -le 35 -and $spent -ge 22) { Log "usage guard: daily spent $([math]::Round($spent,1))pp >= 22 - exiting."; break }
    } catch { Log 'usage guard file unreadable - relying on the daily iteration cap.' }
  }
  # v11: the log folder follows the date; daily budget cap (owner 27.10: at most 20% of the weekly limit per day)
  $logDir = Join-Path $here ('logs\' + (Get-Date -Format 'yyyy-MM-dd')); New-Item -ItemType Directory -Force -Path $logDir | Out-Null
  $cap = 0; if ($cfg.PSObject.Properties.Name -contains 'dailyMaxIterations') { $cap = [int]$cfg.dailyMaxIterations }
  if ($cap -gt 0 -and -not $DryRun) {
    $since = (Get-Date).Date
    if ($cfg.PSObject.Properties.Name -contains 'capSince') { $cs = [datetime]$cfg.capSince; if ($cs.Date -eq $since -and $cs -gt $since) { $since = $cs } }
    $used = @(Get-ChildItem $logDir -Filter 'iteration-*.log' -ErrorAction SilentlyContinue | Where-Object { $_.CreationTime -ge $since -and $_.Length -gt 300 -and -not (Select-String -LiteralPath $_.FullName -Pattern '^RESULT: BLOCKED MODEL_STRONG' -Quiet -ErrorAction SilentlyContinue) }).Count   # chief architect 31.10: a weak->strong hop (RESULT: BLOCKED MODEL_STRONG) is routing, not work - it does not spend the daily cap
    if ($used -ge $cap) {
      $capMessage = "daily cap reached ($used/$cap since $($since.ToString('s')))"
      if ($runOnce) { Log $capMessage; break }
      Log "$capMessage - sleeping 30 min"; $wc = Wait-Loop 30; if ($wc -eq 12) { Log "STOP file found - exiting."; break }; $i--; continue
    }
  }
  $raw = @($cfg.args)
  $isStrong = $useStrongNext   # architect 31.10: the strong run is told it is strong, so it never answers MODEL_STRONG again
  $iterationModel = $(if ($useStrongNext) { [string]$cfg.strongModel } else { [string]$cfg.model })
  $useStrongNext = $false
  # --approve-for-me already selects workspace-write and rejects an explicit --sandbox flag.
  $raw = @('-m',$iterationModel) + $raw
  if (-not $cfg.model) { $j = [array]::IndexOf($raw, '--model'); if ($j -ge 0) { $raw = @($raw[0..($j-1)]) + @($raw[($j+2)..($raw.Length-1)]) } }
  $args2 = $raw | ForEach-Object { $_.Replace('{MODEL}', [string]$cfg.model).Replace('{PROMPT_FILE}', $prompt) }
  $useStdin = ($cfg.PSObject.Properties.Name -contains 'promptViaStdin') -and $cfg.promptViaStdin
  if ($useStdin) { $args2 = @($args2 | Where-Object { $_ -ne "@$prompt" }) }   # v10: the prompt goes through stdin (claude -p)
  elseif ($args2 -contains "@$prompt") {   # pass the prompt text instead of @file if the CLI does not support @file
    $args2 = $args2 | ForEach-Object { if ($_ -eq "@$prompt") { Get-Content $prompt -Raw -Encoding UTF8 } else { $_ } }
  }
  $itLog = Join-Path $logDir ("iteration-{0}-{1:D3}.log" -f (Get-Date -Format 'HHmmss'), $i)
  Log "iteration $i start"
  if ($DryRun) { Log ("DRY RUN: " + $cfg.command + " " + (($args2 | ForEach-Object { if ($_.Length -gt 60) { '<prompt>' } else { $_ } }) -join ' ')); break }

  $psi = New-Object System.Diagnostics.ProcessStartInfo
  $psi.FileName = $cmd.Source
  if ($cmd.Source -like '*.ps1') {   # the Windows installer may ship a PowerShell shim
    $psi.FileName = (Get-Command powershell).Source
    $args2 = @('-NoProfile','-ExecutionPolicy','Bypass','-File',$cmd.Source) + @($args2)
  }
  if ($psi.PSObject.Properties.Name -contains 'ArgumentList' -and $psi.ArgumentList -ne $null) {
    foreach ($a in $args2) { [void]$psi.ArgumentList.Add($a) }
  } else {   # Windows PowerShell 5.1: build a quoted argument string
    $psi.Arguments = ($args2 | ForEach-Object { '"' + ($_ -replace '"', '\"') + '"' }) -join ' '
  }
  # keep all temp/caches on Z: (C: is small) — owner 24.10
  $scratch = 'D:\project\vabes.app\.tmp\loop-cache\' + (Split-Path -Leaf (Split-Path -Parent $here)) + '-' + (Split-Path -Leaf $here)
  foreach ($d in @('temp','npm','yarn','pip','uv','composer','electron','xdg')) { New-Item -ItemType Directory -Force -Path (Join-Path $scratch $d) | Out-Null }
  $ev = $psi.EnvironmentVariables
  $ev['TEMP'] = Join-Path $scratch 'temp'; $ev['TMP'] = Join-Path $scratch 'temp'
  $ev['npm_config_cache'] = Join-Path $scratch 'npm'
  $ev['YARN_CACHE_FOLDER'] = Join-Path $scratch 'yarn'
  $ev['PIP_CACHE_DIR'] = Join-Path $scratch 'pip'
  $ev['UV_CACHE_DIR'] = Join-Path $scratch 'uv'
  $ev['COMPOSER_CACHE_DIR'] = Join-Path $scratch 'composer'
  $ev['ELECTRON_CACHE'] = Join-Path $scratch 'electron'; $ev['electron_config_cache'] = Join-Path $scratch 'electron'
  $ev['XDG_CACHE_HOME'] = Join-Path $scratch 'xdg'
  # temp older than 1 day is ours to clear
  Get-ChildItem (Join-Path $scratch 'temp') -Force -ErrorAction SilentlyContinue | Where-Object { $_.LastWriteTime -lt (Get-Date).AddDays(-1) } | Remove-Item -Recurse -Force -ErrorAction SilentlyContinue
  $psi.WorkingDirectory = $cfg.workdir
  $psi.RedirectStandardOutput = $true; $psi.RedirectStandardError = $true; $psi.UseShellExecute = $false; $psi.CreateNoWindow = $true
  if ($useStdin) { $psi.RedirectStandardInput = $true }
  $p = [System.Diagnostics.Process]::Start($psi)
  if ($useStdin) {
    $inW = New-Object System.IO.StreamWriter($p.StandardInput.BaseStream, (New-Object System.Text.UTF8Encoding($false)))
    $ptext = Get-Content $prompt -Raw -Encoding UTF8; if ($isStrong) { $ptext = "STRONG-MODEL RUN ($iterationModel): you were escalated for the unit the previous run marked MODEL_STRONG. Do that unit NOW yourself; NEVER answer MODEL_STRONG in this run. If it truly needs the architect, append 'NEEDS OPUS <item>' to the board and take the next unit.`n`n" + $ptext }; $inW.Write($ptext); $inW.Flush(); $inW.Close()
  }
  # stream stdout to the iteration log live; stop a CLI that hangs after printing RESULT
  $sw = New-Object System.IO.StreamWriter($itLog, $false, [System.Text.Encoding]::UTF8)
  $errTask = $p.StandardError.ReadToEndAsync()
  $lineTask = $p.StandardOutput.ReadLineAsync()
  $deadline = (Get-Date).AddMinutes([double]$cfg.iterationTimeoutMinutes)
  $result = $null; $resultAt = $null; $done = $true
  while ($true) {
    if ($lineTask.Wait(1000)) {
      $l = $lineTask.Result
      if ($l -eq $null) { break }
      $sw.WriteLine($l); $sw.Flush()
      if ($l -match '^RESULT:') { $result = $l.Trim(); $resultAt = Get-Date }
      $lineTask = $p.StandardOutput.ReadLineAsync()
    }
    if ((Get-Date) -gt $deadline) {
      Log "iteration $i TIMEOUT - killing PID $($p.Id) and its children"
      & taskkill /PID $p.Id /T /F | Out-Null; $done = $false; $fails++; break
    }
    if ($resultAt -and ((Get-Date) - $resultAt).TotalSeconds -gt 90) {
      Log "iteration $i finished but the CLI did not exit - killing PID $($p.Id)"
      & taskkill /PID $p.Id /T /F | Out-Null; break
    }
  }
  [void]$p.WaitForExit(15000)
  $errText = ''; if ($errTask.Wait(5000)) { $errText = $errTask.Result }
  $sw.WriteLine("--- stderr ---"); $sw.WriteLine($errText); $sw.Close()
  $out = (Get-Content $itLog -Raw)
  if (-not $result) { $result = 'RESULT: none' }
  $exit = $(if ($p.HasExited) { $p.ExitCode } else { -1 })
  Log "iteration $i end exit=$exit $result"
  if ($runOnce) { break }
  if ($result -match '^RESULT: BLOCKED MODEL_STRONG') { $useStrongNext = $true; Log 'next iteration routed to strong model'; Start-Sleep -Seconds $cfg.pauseBetweenIterationsSeconds; continue }

  $netErr = $out -match 'Connection lost|ENOTFOUND|ECONNRESET|ETIMEDOUT|EAI_AGAIN|getaddrinfo|\[unavailable\]'
  $kind = $null
  if ($result -eq 'RESULT: none') { $kind = Invoke-LoopClassify $itLog }
  if ($result -ne 'RESULT: none') { $fails = 0; $netFails = 0; $providerWaits = 0; $failRounds = 0 }
  elseif ($kind -eq 'limit') {
    $providerWaits++
    if ($providerWaits -ge 96) { Log "provider unavailable for 48 h - exiting."; break }
    Log "provider limit - waiting 30 min ($providerWaits)"; $wc = Wait-Loop 30; if ($wc -eq 12) { Log "STOP file found - exiting."; break }; continue
  }
  elseif ($kind -eq 'login') {
    $providerWaits++
    if ($providerWaits -ge 96) { Log "provider unavailable for 48 h - exiting."; break }
    Log "login expired - waiting 30 min ($providerWaits)"; $wc = Wait-Loop 30; if ($wc -eq 12) { Log "STOP file found - exiting."; break }; continue
  }
  elseif ($netErr -or ($kind -eq 'network')) {
    $netFails++
    if ($netFails -ge 24) { Log "network down for ~2 h - exiting."; break }
    Log "network error - waiting 5 min ($netFails/24)"; Start-Sleep -Seconds 300; continue
  }
  elseif ($done) { $fails++ }
  if ($fails -ge $cfg.maxConsecutiveFailures) {
    $failRounds++
    if ($failRounds -ge 8) { Log "still failing after 8 rounds - exiting."; break }
    $waitMin = [Math]::Min(30 * [Math]::Pow(2, $failRounds - 1), 180)
    Log "too many failures in a row ($fails) - waiting $waitMin min (round $failRounds)"
    $fails = 0
    $wc = Wait-Loop $waitMin; if ($wc -eq 12) { Log "STOP file found - exiting."; break }; continue
  }
  if ($result -match 'RESULT: IDLE') { Log "idle - sleeping $($cfg.idlePauseMinutes) min"; $wc = Wait-Loop $cfg.idlePauseMinutes; if ($wc -eq 12) { Log "STOP file found - exiting."; break } }
  else { Start-Sleep -Seconds $cfg.pauseBetweenIterationsSeconds }
}
[W.P]::SetThreadExecutionState([Convert]::ToUInt32("80000000",16)) | Out-Null
Remove-Item $pidFile -ErrorAction SilentlyContinue
Log "loop finished"
