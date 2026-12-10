# Register or remove per-user autostart tasks for the Vabes board (no elevation).
param([switch]$WhatIf, [switch]$Remove, [switch]$NoVbs, [int]$TestVbsProbeExitCode = -1, [switch]$TestNoConhost)

$ErrorActionPreference = 'Stop'
$TaskStartName = 'Vabes Board Start'
$TaskWatchdogName = 'Vabes Board Watchdog'
$root = [IO.Path]::GetFullPath((Split-Path -Parent $PSScriptRoot))
$marker = Join-Path $root '.tmp\install-autostart-registered.marker'
$startScript = Join-Path $PSScriptRoot 'start-monitor.ps1'
$watchdogScript = Join-Path $PSScriptRoot 'board-watchdog.ps1'
# A task that starts powershell.exe directly shows its console (a Windows Terminal window) before -WindowStyle Hidden
# applies. wscript has no console; run-hidden.vbs starts the same PowerShell command with its console hidden from the start.
$wscript = Join-Path $env:WINDIR 'System32\wscript.exe'
$hiddenRunner = Join-Path $PSScriptRoot 'run-hidden.vbs'
$startArgs = "//B //Nologo `"$hiddenRunner`" `"$startScript`" -NoWindow -RequestedBy autostart -Reason logon"
$watchArgs = "//B //Nologo `"$hiddenRunner`" `"$watchdogScript`""
$runner = $wscript
$conhost = Join-Path $env:WINDIR 'System32\conhost.exe'

# AUTOSTART-1: with VBScript disabled by policy or not installed, a wscript task fails silently and the board never starts.
# Probe it first; without it, conhost --headless runs the same PowerShell command with no window; with neither, register nothing.
function Get-VbsProblem {
  if ($NoVbs) { return 'задан ключ -NoVbs' }
  if (-not (Test-Path -LiteralPath $wscript -PathType Leaf)) { return "нет файла $wscript" }
  $code = $TestVbsProbeExitCode
  if ($code -lt 0) {
    $probe = Join-Path $env:TEMP ('vabes-vbs-probe-' + [guid]::NewGuid().ToString('N') + '.vbs')
    try {
      [IO.File]::WriteAllText($probe, 'WScript.Quit 7', [Text.Encoding]::ASCII)
      # Probe wscript itself (the tasks run it): a rule that blocks only wscript must fail here, not at logon.
      $p = Start-Process -FilePath $wscript -ArgumentList @('//B', '//Nologo', "`"$probe`"") -WindowStyle Hidden -PassThru
      $null = $p.Handle # PowerShell 5.1 keeps ExitCode only while a handle is open
      if ($p.WaitForExit(15000)) { $code = $p.ExitCode } else { try { $p.Kill() } catch {}; $code = -3 }
    } catch { $code = -2 } finally { Remove-Item -LiteralPath $probe -Force -ErrorAction SilentlyContinue }
  }
  if ($code -ne 7) { return "пробный VBScript не выполнился (код $code): Windows Script Host отключён политикой или VBScript не установлен" }
  return $null
}

function Get-TaskXml([string]$description, [string]$command, [string]$arguments, [hashtable]$trigger) {
  $startBoundary = if ($trigger.AtLogon) { '' } else { "<StartBoundary>$([datetime]::Now.ToString('s'))</StartBoundary>" }
  $triggerXml = if ($trigger.AtLogon) {
    '<Triggers><LogonTrigger><Enabled>true</Enabled></LogonTrigger></Triggers>'
  } else {
    "<Triggers><TimeTrigger><Repetition><Interval>PT$($trigger.IntervalMinutes)M</Interval></Repetition><Enabled>true</Enabled>$startBoundary</TimeTrigger></Triggers>"
  }
  return @"
<Task version="1.2" xmlns="http://schemas.microsoft.com/windows/2004/02/mit/task">
  <RegistrationInfo><Description>$description</Description></RegistrationInfo>
  $triggerXml
  <Principals><Principal id="Author"><LogonType>InteractiveToken</LogonType><RunLevel>LeastPrivilege</RunLevel></Principal></Principals>
  <Settings>
    <MultipleInstancesPolicy>IgnoreNew</MultipleInstancesPolicy>
    <DisallowStartIfOnBatteries>false</DisallowStartIfOnBatteries>
    <StopIfGoingOnBatteries>false</StopIfGoingOnBatteries>
    <AllowHardTerminate>true</AllowHardTerminate>
    <StartWhenAvailable>true</StartWhenAvailable>
    <RunOnlyIfNetworkAvailable>false</RunOnlyIfNetworkAvailable>
    <Enabled>true</Enabled>
    <Hidden>true</Hidden>
    <ExecutionTimeLimit>PT2H</ExecutionTimeLimit>
    <Priority>7</Priority>
  </Settings>
  <Actions Context="Author">
    <Exec>
      <Command>$command</Command>
      <Arguments>$arguments</Arguments>
      <WorkingDirectory>$root</WorkingDirectory>
    </Exec>
  </Actions>
</Task>
"@
}

function Show-TaskDefinitions {
  Write-Output "TASK $TaskStartName"
  Write-Output "  trigger: At logon (current user)"
  Write-Output "  hidden: true"
  Write-Output "  action: $runner $startArgs"
  Write-Output "TASK $TaskWatchdogName"
  Write-Output "  trigger: every 5 minutes"
  Write-Output "  hidden: true"
  Write-Output "  action: $runner $watchArgs"
}

function Remove-VabesAutostartTasks {
  foreach ($name in @($TaskStartName, $TaskWatchdogName)) {
  if (Get-ScheduledTask -TaskName $name -ErrorAction SilentlyContinue) {
      Unregister-ScheduledTask -TaskName $name -Confirm:$false
    }
  }
  if (Test-Path -LiteralPath $marker) { Remove-Item -LiteralPath $marker -Force }
}

function Install-VabesAutostartTasks {
  $startXml = Get-TaskXml 'Start Vabes board hidden at logon.' $runner $startArgs @{ AtLogon = $true }
  $watchXml = Get-TaskXml 'Watch Vabes board health every five minutes.' $runner $watchArgs @{ IntervalMinutes = 5 }
  Register-ScheduledTask -TaskName $TaskStartName -Xml $startXml -Force | Out-Null
  Register-ScheduledTask -TaskName $TaskWatchdogName -Xml $watchXml -Force | Out-Null
  if (!(Test-Path -LiteralPath (Split-Path $marker) -PathType Container)) {
    New-Item -ItemType Directory -Path (Split-Path $marker) -Force | Out-Null
  }
  [IO.File]::WriteAllText($marker, (Get-Date).ToString('o'), [Text.UTF8Encoding]::new($false))
}

if (-not $Remove) {
  $vbsProblem = Get-VbsProblem
  if ($vbsProblem) {
    if ($TestNoConhost -or -not (Test-Path -LiteralPath $conhost -PathType Leaf)) {
      Write-Output "ОШИБКА: автозапуск не установлен. VBScript недоступен ($vbsProblem), а для запуска без окна нет и $conhost. Запускайте табло вручную: launch\start-monitor.ps1"
      exit 1
    }
    Write-Output "Внимание: VBScript недоступен ($vbsProblem). Задачи будут запускаться через conhost.exe --headless, тоже без окна."
    $runner = $conhost
    # conhost waits for the script (IgnoreNew still works) but always reports exit code 0; nothing reads LastTaskResult.
    $psCommand = "--headless `"$(Join-Path $env:WINDIR 'System32\WindowsPowerShell\v1.0\powershell.exe')`" -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File"
    $startArgs = "$psCommand `"$startScript`" -NoWindow"
    $watchArgs = "$psCommand `"$watchdogScript`""
  }
}

if ($WhatIf) {
  Show-TaskDefinitions
  Write-Output 'WHATIF: no scheduled tasks were registered'
  exit 0
}

if ($Remove) {
  Remove-VabesAutostartTasks
  Write-Output "Removed tasks: $TaskStartName, $TaskWatchdogName"
  exit 0
}

Show-TaskDefinitions
Install-VabesAutostartTasks
Write-Output "Installed or updated tasks: $TaskStartName, $TaskWatchdogName"