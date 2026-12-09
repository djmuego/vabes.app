# Vabes night conveyor loop v3 (2026-12-07, architect Vabes): + provider budget guard (see v3 block below).
# Vabes night conveyor loop v2 (2026-12-06, architect Vabes). Base: Moon Control loop (copy of webmoon claude-sonnet-loop).
# v2: 'Now:' clock line on top of every prompt; caches in cfg.scratchRoot (default logs\cache); after each iteration pushes local branches
# whose name starts with cfg.pushPrefix from cfg.pushRepo (no force, never main); RESULT: LIBRARY pauses cfg.libraryPauseMinutes;
# git/gh/GCM never prompt; RESULT: BLOCKED or 2 failures -> STOP with HOLD.
# Stop: create a file named STOP next to this script (or press Ctrl+C).
# Logs: .\logs\<date>\iteration-<n>.log and .\logs\loop.log
param([switch]$DryRun)
$ErrorActionPreference = 'Stop'
$runOnce = $env:VABES_LOOP_ONCE -eq '1'
$env:VABES_LOOP_ONCE = $null
$here   = if ($env:LOOP_HERE) { $env:LOOP_HERE.TrimEnd('\') } else { Split-Path -Parent $MyInvocation.MyCommand.Path }   # start-loop.cmd runs this file as a script block
$cfg    = Get-Content (Join-Path $here 'config.json') -Raw | ConvertFrom-Json
$prompt = Join-Path $here 'iteration-prompt.md'
$stop   = Join-Path $here 'STOP'
$logDir = Join-Path $here ('logs\' + (Get-Date -Format 'yyyy-MM-dd'))
New-Item -ItemType Directory -Force -Path $logDir | Out-Null
$loopLog = Join-Path $here 'logs\loop.log'
$env:GIT_TERMINAL_PROMPT = '0'; $env:GCM_INTERACTIVE = 'never'; $env:GH_PROMPT_DISABLED = '1'   # the push step must never wait for a credential prompt
function Log($m) { $line = "$(Get-Date -Format 's') $m"; Add-Content -Path $loopLog -Value $line; Write-Host $line }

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
      try { $c = Get-CimInstance Win32_Process -Filter "ProcessId=$old" -ErrorAction Stop; if ($c.CommandLine -and $c.CommandLine -notlike '*cursor-loop*.ps1*' -and $c.CommandLine -notlike '*loop-main.ps1*') { $alive = $null } } catch {}
    }
  }
  if ($alive) { Log "another loop is already running (PID $old) - exiting."; exit 3 }
  if ($old -ne $PID) { Log "stale loop.pid ($old, not a loop - e.g. after a reboot) - taking over." }
}
Set-Content -Path $pidFile -Value $PID

# v2.1: long sleeps in 15-minute chunks with a heartbeat line (the board must not see a sleeping loop as stuck) and a STOP check
function Sleep-Beat([int]$seconds, [string]$label) {
  $until = (Get-Date).AddSeconds($seconds)
  while ((Get-Date) -lt $until) {
    $left = [int](($until - (Get-Date)).TotalSeconds); if ($left -le 0) { break }
    Start-Sleep -Seconds ([Math]::Min(900, $left))
    if (Test-Path $stop) { Log "$label - STOP found during the pause"; return }
    if ((Get-Date) -lt $until) { Log ("$label - still waiting, next iteration at " + $until.ToString('HH:mm')) }
  }
}
# ---- v3 (07.12, architect Vabes): «защита от дурака» по лимитам провайдеров (слово владельца 07.12 13:00) ----
# 1) общий бюджет провайдера на все дорожки всех проектов: не больше N запусков за скользящие 24 часа (budgets.json);
# 2) лимит провайдера увидели один раз — файл <provider>.blocked, все дорожки этого провайдера встают (HOLD) или ждут сброса;
# 3) потолок дорожки считается за скользящие 24 часа, а не с полуночи (ночь через полночь больше не даёт двойной потолок);
# 4) нет открытой строки своей метки в очереди — CLI не запускается вообще (ноль токенов на простой);
# 5) одна и та же задача три итерации подряд без «частично» — HOLD (защита от кругового смоука).
function Get-Provider($c) {
  if ($c.PSObject.Properties.Name -contains 'provider' -and $c.provider) { return ([string]$c.provider).ToLower() }
  $n = ([string]$c.command).ToLower()
  if ($n -match 'agy|antigravity') { return 'antigravity' }
  if ($n -match 'codex') { return 'codex' }
  if ($n -match 'claude') { return 'claude' }
  if ($n -match 'cursor') { return 'cursor' }
  if ($n -match 'gemini') { return 'gemini' }
  return $n
}
function Get-BudgetDir($c) {
  $d = $(if (($c.PSObject.Properties.Name -contains 'budgetDir') -and $c.budgetDir) { [string]$c.budgetDir } else { 'D:\project\logs\_tools\budget' })
  New-Item -ItemType Directory -Force -Path $d | Out-Null
  return $d
}
function Get-ProviderCap($dir, $prov) {
  $defaults = @{ 'codex' = 12; 'claude' = 40; 'antigravity' = 10; 'cursor' = 20; 'gemini' = 20 }
  $capV = $(if ($defaults.ContainsKey($prov)) { $defaults[$prov] } else { 10 })
  $f = Join-Path $dir 'budgets.json'
  if (Test-Path $f) {
    try { $b = Get-Content $f -Raw -Encoding UTF8 | ConvertFrom-Json; if ($b.PSObject.Properties.Name -contains $prov) { $capV = [int]$b.$prov.per24h } } catch {}
  }
  return $capV
}
function Get-ProviderUsed($dir, $prov) {
  $f = Join-Path $dir ("ledger-" + $prov + ".log")
  if (-not (Test-Path $f)) { return 0 }
  $from = (Get-Date).AddHours(-24)
  $n = 0
  foreach ($line in (Get-Content $f -Encoding UTF8 -ErrorAction SilentlyContinue)) {
    $t = ($line -split "`t")[0]
    try { if ([datetime]::Parse($t, [Globalization.CultureInfo]::InvariantCulture) -ge $from) { $n++ } } catch {}
  }
  return $n
}
function Add-ProviderUse($dir, $prov, $lane) {
  $f = Join-Path $dir ("ledger-" + $prov + ".log")
  Add-Content -Path $f -Value ((Get-Date -Format 's') + "`t" + $lane) -Encoding UTF8
}
function Get-LimitText($text) {
  $m = [regex]::Match($text, "(?im)^.*(usage limit|hit your [a-z0-9 -]{0,20}limit|rate[ _]limit|quota (exceeded|exhausted)|exceeded your current quota|out of credits|purchase more credits|resource_exhausted|429 too many requests|limit reached).*$")
  if ($m.Success) { return $m.Value.Trim() } else { return $null }
}
function Get-ResetTime($text) {
  $m = [regex]::Match($text, '(?i)try again at ([A-Z][a-z]{2})[a-z]* (\d{1,2})(?:st|nd|rd|th)?,? (\d{4}),? (\d{1,2}):(\d{2}) ?([AP]M)')
  if ($m.Success) {
    try { return [datetime]::ParseExact(($m.Groups[1].Value + ' ' + $m.Groups[2].Value + ' ' + $m.Groups[3].Value + ' ' + $m.Groups[4].Value + ':' + $m.Groups[5].Value + ' ' + $m.Groups[6].Value.ToUpper()), 'MMM d yyyy h:mm tt', [Globalization.CultureInfo]::InvariantCulture) } catch {}
  }
  $m = [regex]::Match($text, '(?i)resets? (?:at|on) (\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?(?:Z|[+-]\d{2}:\d{2})?)')
  if ($m.Success) { try { return ([datetimeoffset]::Parse($m.Groups[1].Value, [Globalization.CultureInfo]::InvariantCulture)).LocalDateTime } catch {} }
  $m = [regex]::Match($text, '\|(\d{10})\b')
  if ($m.Success) { try { return ([datetimeoffset]::FromUnixTimeSeconds([int64]$m.Groups[1].Value)).LocalDateTime } catch {} }
  $m = [regex]::Match($text, '(?i)resets? (?:at )?(\d{1,2})(?::(\d{2}))? ?([ap]m)')
  if ($m.Success) {
    $h = [int]$m.Groups[1].Value % 12; if ($m.Groups[3].Value.ToLower() -eq 'pm') { $h += 12 }
    $mi = $(if ($m.Groups[2].Success -and $m.Groups[2].Value) { [int]$m.Groups[2].Value } else { 0 })
    $t = (Get-Date).Date.AddHours($h).AddMinutes($mi); if ($t -le (Get-Date)) { $t = $t.AddDays(1) }
    return $t
  }
  return $null
}
function Test-QueueHasWork($c) {
  if (-not (($c.PSObject.Properties.Name -contains 'queueFile') -and $c.queueFile)) { return $true }   # no queue configured: the agent decides
  $qf = [string]$c.queueFile
  if (-not (Test-Path $qf)) { return $true }
  $label = $(if (($c.PSObject.Properties.Name -contains 'queueLabel') -and $c.queueLabel) { [string]$c.queueLabel } else { '' })
  foreach ($line in (Get-Content $qf -Encoding UTF8 -ErrorAction SilentlyContinue)) {
    if ($line -notmatch '^\s*- \[ \] ') { continue }
    if (-not $label) { return $true }
    if ($line.Contains($label)) { return $true }
    if ($line -notmatch 'исп:') { return $true }   # unlabeled lines belong to the lane's own queue
  }
  return $false
}

$cmd = (Get-Command $cfg.command -ErrorAction SilentlyContinue)
if (-not $cmd) { Log "ERROR: '$($cfg.command)' not found. Install and log in to the CLI first."; exit 2 }

$fails = 0; $netFails = 0
$prov = Get-Provider $cfg; $budgetDir = Get-BudgetDir $cfg; $lastTaskId = ''; $sameTask = 0
for ($i = 1; $i -le $cfg.maxIterations; $i++) {
  if (Test-Path $stop) { Log "STOP file found - exiting."; break }
  try { $cfg = Get-Content (Join-Path $here 'config.json') -Raw | ConvertFrom-Json } catch { Log 'config.json unreadable - keeping the previous settings' }   # 31.10: re-read config every iteration (caps/flags apply without a restart)
  # v11: the log folder follows the date; daily budget cap (owner 27.10: at most 20% of the weekly limit per day)
  $logDir = Join-Path $here ('logs\' + (Get-Date -Format 'yyyy-MM-dd')); New-Item -ItemType Directory -Force -Path $logDir | Out-Null
  # v3: provider limit seen by any lane -> every lane of that provider stops (or waits for a reset that is less than 6 h away)
  $prov = Get-Provider $cfg; $budgetDir = Get-BudgetDir $cfg
  $blockedFile = Join-Path $budgetDir ($prov + '.blocked')
  if (Test-Path $blockedFile) {
    $bl = $null; try { $bl = Get-Content $blockedFile -Raw -Encoding UTF8 | ConvertFrom-Json } catch {}
    $resetAt = $null; if ($bl -and $bl.reset) { try { $resetAt = [datetime]::Parse([string]$bl.reset, [Globalization.CultureInfo]::InvariantCulture) } catch {} }
    if ($resetAt -and (Get-Date) -ge $resetAt.AddMinutes(5)) { Remove-Item $blockedFile -ErrorAction SilentlyContinue; Log "provider $prov limit reset passed ($resetAt) - unblocked" }
    elseif ($resetAt -and ($resetAt - (Get-Date)).TotalHours -le 6) { Log "provider $prov blocked until $resetAt - waiting"; Sleep-Beat ([int](($resetAt.AddMinutes(5) - (Get-Date)).TotalSeconds)) 'provider limit'; $i--; continue }
    else {
      $why = $(if ($bl -and $bl.text) { [string]$bl.text } else { 'see ' + $blockedFile })
      $until = $(if ($resetAt) { ' until ' + $resetAt.ToString('yyyy-MM-dd HH:mm') } else { '' })
      Set-Content -Path $stop -Value ("HOLD - provider limit (" + $prov + ")" + $until + ": " + $why) -Encoding UTF8
      Log "provider $prov blocked$until - HOLD written, exiting."; break
    }
  }
  $pCap = Get-ProviderCap $budgetDir $prov; $pUsed = Get-ProviderUsed $budgetDir $prov
  if ($pUsed -ge $pCap) { Log "provider budget reached ($prov $pUsed/$pCap in 24 h, budgets.json) - sleeping 60 min"; Sleep-Beat 3600 'provider budget'; $i--; continue }
  $cap = 0; if ($cfg.PSObject.Properties.Name -contains 'dailyMaxIterations') { $cap = [int]$cfg.dailyMaxIterations }
  if ($cap -gt 0) {
    $since = (Get-Date).AddHours(-24)   # v3: rolling 24 h, not since midnight (a night across midnight no longer gets a double cap)
    if ($cfg.PSObject.Properties.Name -contains 'capSince') { try { $cs = [datetime]$cfg.capSince; if ($cs -gt $since) { $since = $cs } } catch {} }
    $capDirs = @((Join-Path $here ('logs\' + (Get-Date).ToString('yyyy-MM-dd'))), (Join-Path $here ('logs\' + (Get-Date).AddDays(-1).ToString('yyyy-MM-dd'))))
    $used = @($capDirs | Where-Object { Test-Path $_ } | ForEach-Object { Get-ChildItem $_ -Filter 'iteration-*.log' -ErrorAction SilentlyContinue } | Where-Object { $_.CreationTime -ge $since -and $_.Length -gt 300 }).Count
    if ($used -ge $cap -and $runOnce) { Log "daily cap reached ($used/$cap) - exiting."; break }
    if ($used -ge $cap) { Log "lane cap reached ($used/$cap in 24 h) - sleeping 30 min"; Sleep-Beat 1800 'lane cap'; $i--; continue }
  }
  if (-not (Test-QueueHasWork $cfg)) { Log "queue: no open line for this lane - no CLI call, sleeping $($cfg.idlePauseMinutes) min"; Sleep-Beat ([int]($cfg.idlePauseMinutes * 60)) 'idle (empty queue)'; $i--; continue }   # v3: zero tokens when idle
  $raw = @($cfg.args)
  if (-not $cfg.model) { $j = [array]::IndexOf($raw, '--model'); if ($j -ge 0) { $raw = @($raw[0..($j-1)]) + @($raw[($j+2)..($raw.Length-1)]) } }
  $args2 = $raw | ForEach-Object { $_.Replace('{MODEL}', [string]$cfg.model).Replace('{PROMPT_FILE}', $prompt) }
  $useStdin = ($cfg.PSObject.Properties.Name -contains 'promptViaStdin') -and $cfg.promptViaStdin
  $laneName = $(if ($cfg.PSObject.Properties.Name -contains 'laneName') { [string]$cfg.laneName } else { Split-Path -Leaf $here })
  $ramFree = '?'; try { $ramFree = [math]::Round((Get-CimInstance Win32_OperatingSystem -ErrorAction Stop).FreePhysicalMemory / 1MB, 1) } catch {}
  $nowLine = 'Now: ' + (Get-Date -Format 'yyyy-MM-dd HH:mm') + ' (UTC' + (Get-Date -Format 'zzz') + ') | lane: ' + $laneName + ' | iteration: ' + $i + ' | free RAM: ' + $ramFree + ' GB | use only this time, never invent timestamps'
  $promptText = $nowLine + "`n`n" + (Get-Content $prompt -Raw -Encoding UTF8)
  if ($useStdin) { $args2 = @($args2 | Where-Object { $_ -ne "@$prompt" }) }   # v10: the prompt goes through stdin (claude -p)
  elseif ($args2 -contains "@$prompt") {   # pass the prompt text instead of @file if the CLI does not support @file
    $args2 = $args2 | ForEach-Object { if ($_ -eq "@$prompt") { $promptText } else { $_ } }
  }
  $itLog = Join-Path $logDir ("iteration-{0}-{1:D3}.log" -f (Get-Date -Format 'HHmmss'), $i)
  Log "iteration $i start"
  if ($DryRun) { Log ("DRY RUN: " + $cfg.command + " " + (($args2 | ForEach-Object { if ($_.Length -gt 60) { '<prompt>' } else { $_ } }) -join ' ')); break }
  Add-ProviderUse $budgetDir $prov $laneName   # v3: provider ledger (all lanes, all projects)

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
  # keep all temp/caches inside the project folder (never in the Windows profile)
  $scratchBase = $(if (($cfg.PSObject.Properties.Name -contains 'scratchRoot') -and $cfg.scratchRoot) { [string]$cfg.scratchRoot } else { Join-Path $here 'logs\cache' })
  $scratch = Join-Path $scratchBase (Split-Path -Leaf $here)
  foreach ($d in @('temp','npm','yarn','pip','uv','uv-python','pnpm-store','bun','composer','electron','xdg')) { New-Item -ItemType Directory -Force -Path (Join-Path $scratch $d) | Out-Null }
  $ev = $psi.EnvironmentVariables
  $ev['TEMP'] = Join-Path $scratch 'temp'; $ev['TMP'] = Join-Path $scratch 'temp'
  $ev['npm_config_cache'] = Join-Path $scratch 'npm'
  $ev['YARN_CACHE_FOLDER'] = Join-Path $scratch 'yarn'
  $ev['PIP_CACHE_DIR'] = Join-Path $scratch 'pip'
  $ev['UV_CACHE_DIR'] = Join-Path $scratch 'uv'
  $ev['UV_PYTHON_INSTALL_DIR'] = Join-Path $scratch 'uv-python'
  $ev['npm_config_store_dir'] = Join-Path $scratch 'pnpm-store'
  $ev['BUN_INSTALL_CACHE_DIR'] = Join-Path $scratch 'bun'
  # background loop: credential prompts must fail fast instead of hanging until the timeout
  $ev['GIT_TERMINAL_PROMPT'] = '0'; $ev['GCM_INTERACTIVE'] = 'never'; $ev['GH_PROMPT_DISABLED'] = '1'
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
    $inW.Write($promptText); $inW.Flush(); $inW.Close()
  }
  # stream stdout to the iteration log live; stop a CLI that hangs after printing RESULT
  $sw = New-Object System.IO.StreamWriter($itLog, $false, [System.Text.Encoding]::UTF8)
  $errTask = $p.StandardError.ReadToEndAsync()
  $lineTask = $p.StandardOutput.ReadLineAsync()
  $deadline = (Get-Date).AddMinutes([double]$cfg.iterationTimeoutMinutes)
  $deadlineLabel = $deadline.ToString('yyyy-MM-dd HH:mm:ss')
  Log "iteration $i waiting (deadline $deadlineLabel)"
  $nextWaitLog = (Get-Date).AddMinutes(10)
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
    if ((Get-Date) -ge $nextWaitLog) {
      Log "iteration $i waiting (deadline $deadlineLabel)"
      $nextWaitLog = (Get-Date).AddMinutes(10)
    }
  }
  [void]$p.WaitForExit(15000)
  $errText = ''; if ($errTask.Wait(5000)) { $errText = $errTask.Result }
  $sw.WriteLine("--- stderr ---"); $sw.WriteLine($errText); $sw.Close()
  $out = (Get-Content $itLog -Raw)
  if (-not $result) { $result = 'RESULT: none' }
  $exit = $(if ($p.HasExited) { $p.ExitCode } else { -1 })
  Log "iteration $i end exit=$exit $result"
  # v3: provider limit -> mark the provider blocked for every lane, no retries
  if ($result -eq 'RESULT: none' -or $exit -ne 0) {
    $tailText = [string]$errText + "`n" + $(if ($out -and $out.Length -gt 4000) { $out.Substring($out.Length - 4000) } else { [string]$out })
    $lim = Get-LimitText $tailText
    if ($lim) {
      $rst = Get-ResetTime $tailText
      $obj = [ordered]@{ provider = $prov; lane = $laneName; at = (Get-Date -Format 's'); reset = $(if ($rst) { $rst.ToString('s') } else { $null }); text = $lim }
      ($obj | ConvertTo-Json) | Set-Content -Path (Join-Path $budgetDir ($prov + '.blocked')) -Encoding UTF8
      Log ("provider limit detected (" + $prov + "): " + $lim + " - provider blocked for all lanes")
      $fails = 0; continue
    }
  }
  # v2: push step (trusted script, not the agent): local branches named <pushPrefix>* that are ahead of origin; no force, never main
  if (($cfg.PSObject.Properties.Name -contains 'pushRepo') -and $cfg.pushRepo -and ($cfg.PSObject.Properties.Name -contains 'pushPrefix') -and $cfg.pushPrefix) {
    $eapOld = $ErrorActionPreference; $ErrorActionPreference = 'Continue'   # PS 5.1: native stderr must not become a terminating error
    try {
      $pfx = [string]$cfg.pushPrefix
      $brs = @(& git -C $cfg.pushRepo for-each-ref --format='%(refname:short)' 'refs/heads/' 2>$null)
      foreach ($b in $brs) {
        if (-not $b) { continue }
        if (-not $b.StartsWith($pfx) -or $b -notmatch '^[A-Za-z0-9._/-]+$' -or $b -match '(^|/)(main|master)$') { continue }
        $ahead = (& git -C $cfg.pushRepo rev-list --count ("origin/" + $b + ".." + $b) 2>$null)
        if ($LASTEXITCODE -ne 0) { $ahead = 'new' }
        if ($ahead -eq 'new' -or [int]$ahead -gt 0) {
          $po = (& git -C $cfg.pushRepo push -u origin ("refs/heads/" + $b + ":refs/heads/" + $b) 2>&1 | Out-String).Trim()
          Log ("push " + $b + " (" + $ahead + "): exit " + $LASTEXITCODE + " " + (($po -split "`n") | Select-Object -Last 1))
        }
      }
    } catch { Log ("push step error: " + $_) } finally { $ErrorActionPreference = $eapOld }
  }
  if ($result -match '^RESULT:\s*BLOCKED') {   # architect rule 05.12: blocker -> stop until the architect decides
    Set-Content -Path $stop -Value ("HOLD - architect needed: " + $result) -Encoding UTF8
    Log "BLOCKED - HOLD written to STOP, loop stops until the architect decides."; break
  }
  $tid = $null; $mm = [regex]::Match([string]$result, '^RESULT:\s*IMPLEMENT\s+(\S+)')
  if ($mm.Success) { $tid = $mm.Groups[1].Value }
  if ($tid -and $tid -eq $lastTaskId -and $result -notmatch 'частично|partial') { $sameTask++ } else { $sameTask = 0 }
  $lastTaskId = $(if ($tid) { $tid } else { '' })
  if ($sameTask -ge 2) { Set-Content -Path $stop -Value ("HOLD - task " + $tid + " finished 3 times in a row (loop guard v3)") -Encoding UTF8; Log "same task $tid three times in a row - HOLD written, exiting."; break }
  if ($runOnce) { break }

  $netErr = $out -match 'Connection lost|ENOTFOUND|ECONNRESET|ETIMEDOUT|EAI_AGAIN|getaddrinfo|\[unavailable\]'
  if ($result -ne 'RESULT: none') { $fails = 0; $netFails = 0 }
  elseif ($netErr) {
    $netFails++
    if ($netFails -ge 24) { Log "network down for ~2 h - exiting."; break }
    Log "network error - waiting 5 min ($netFails/24)"; Start-Sleep -Seconds 300; continue
  }
  elseif ($done) { $fails++ }
  if ($fails -ge $cfg.maxConsecutiveFailures) { Set-Content -Path $stop -Value ("HOLD - architect needed: $fails failed iterations in a row") -Encoding UTF8; Log "too many failures in a row ($fails) - HOLD written, exiting."; break }
  if ($result -match 'RESULT: IDLE') { Log "idle - sleeping $($cfg.idlePauseMinutes) min"; Sleep-Beat ([int]($cfg.idlePauseMinutes * 60)) 'idle' }
  elseif ($result -match 'RESULT: LIBRARY') { $lp = $(if ($cfg.PSObject.Properties.Name -contains 'libraryPauseMinutes') { [double]$cfg.libraryPauseMinutes } else { 10 }); Log "library step done - sleeping $lp min"; Sleep-Beat ([int]($lp * 60)) 'library pause' }
  else { Sleep-Beat ([int]$cfg.pauseBetweenIterationsSeconds) 'pause' }
}
[W.P]::SetThreadExecutionState([Convert]::ToUInt32("80000000",16)) | Out-Null
Remove-Item $pidFile -ErrorAction SilentlyContinue
Log "loop finished"
