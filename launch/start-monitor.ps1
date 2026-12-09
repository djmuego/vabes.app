# vabes.app — запуск табло (архитектор 31.10): порядок в _ПУЛЬТ, ярлык на рабочем столе, перезапуск сервера без окна, проверка версии, окно табло.
# Папка продукта — родитель launch\ (канон D:\project\vabes.app; app\ — код, .tmp\ — журналы). Скрипт от имени папки не зависит.
# Windows open only with -OpenWindow (the owner's shortcut via start-monitor.vbs); any other caller, including agents, never opens one.
param([switch]$Background, [switch]$ForceRestart, [switch]$NoWindow, [switch]$OpenWindow, [switch]$TestWindowLaunchPlan, [string]$RequestedBy = 'start-monitor.ps1', [string]$Reason = 'start')
$env:VABES_RESTART_BY = $RequestedBy; $env:VABES_RESTART_REASON = $Reason
if ($TestWindowLaunchPlan) {
  @{ openWindow = [bool]$OpenWindow; msedge = [bool]$OpenWindow; companion = [bool]$OpenWindow } | ConvertTo-Json -Compress
  exit 0
}

$ErrorActionPreference = 'Continue'
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding($false)
$root = Split-Path -Parent $PSScriptRoot; $mon = Join-Path $root 'app'; $P = 'D:\project\_ПУЛЬТ'   # 01.11: папка продукта = родитель launch\ (переименование папки ничего не ломает)
$tmp = Join-Path $root '.tmp'; New-Item -ItemType Directory -Force -Path $tmp | Out-Null
if (-not $NoWindow) { try { Start-Transcript -Path (Join-Path $tmp 'loops-monitor-start.log') -Append | Out-Null } catch {} }
Write-Host "Табло циклов — запуск $(Get-Date -Format 'dd.MM HH:mm:ss')" -ForegroundColor Cyan
# Opening the shortcut again must not tear down an already healthy board and its MCP sessions.
if (-not $ForceRestart) {
  try {
    $existingStatus = Invoke-RestMethod 'http://127.0.0.1:7090/api/status' -TimeoutSec 2 -UseBasicParsing
    if ($existingStatus.version) {
      if ($NoWindow) { try { Stop-Transcript | Out-Null } catch {}; exit 0 }
      Write-Host "Табло v$($existingStatus.version) уже работает." -ForegroundColor Green
      if ($OpenWindow) { Start-Process msedge -ArgumentList '--app=http://127.0.0.1:7090', '--start-maximized' }
      try { Stop-Transcript | Out-Null } catch {}
      exit 0
    }
  } catch {}
}
if (-not $NoWindow) {
  # 1) порядок в _ПУЛЬТ (один раз) и ярлык «Табло циклов» на рабочем столе
  try { & (Join-Path $root 'launch\tidy-pult.ps1') } catch { Write-Host "Порядок в пульте: $_" -ForegroundColor Yellow }
  try {
    $desk = [Environment]::GetFolderPath('Desktop'); $ws = New-Object -ComObject WScript.Shell
    $s = $ws.CreateShortcut((Join-Path $desk 'Табло циклов.lnk'))
    $s.TargetPath = Join-Path $env:WINDIR 'System32\wscript.exe'
    $s.Arguments = '//B //NoLogo "' + (Join-Path $PSScriptRoot 'start-monitor.vbs') + '"'
    $s.WorkingDirectory = $root; $s.WindowStyle = 7
    $owlIcon = Join-Path $root 'widget\VabesWidget.ico'
    $shortcutIcon = if (Test-Path -LiteralPath $owlIcon) { $owlIcon } else { Join-Path $P 'icons\tablo.ico' }
    $s.IconLocation = $shortcutIcon + ',0'; $s.Save()
  } catch { Write-Host "Ярлык: $_" -ForegroundColor Yellow }
}
# 2) restart only this product's board process; never kill an unrelated Node server.
$monitorPath = Join-Path $mon 'monitor.mjs'
$old = @(Get-CimInstance Win32_Process -Filter "Name='node.exe'" -ErrorAction SilentlyContinue | Where-Object { $_.CommandLine -like "*$monitorPath*" })
foreach ($p in $old) { Stop-Process -Id $p.ProcessId -Force -ErrorAction SilentlyContinue }
if ($old.Count) { Write-Host "Остановлен старый сервер табло: $($old.Count)" -ForegroundColor Yellow; Start-Sleep -Milliseconds 800 }
try { $busy = @(Get-NetTCPConnection -LocalPort 7090 -State Listen -ErrorAction Stop) } catch { $busy = @() }
if ($busy.Count) {
  Write-Host "Порт 7090 занят другим процессом. Журнал и процесс сохранены; проверь порт вручную." -ForegroundColor Red
  try { Stop-Transcript | Out-Null } catch {}
  exit 3
}
# PATH для скрытого табло: Cursor Agent / CLI часто только в User PATH (интерактивный шелл видит, monitor — нет).
$agentBin = Join-Path $env:LOCALAPPDATA 'cursor-agent'
if (Test-Path -LiteralPath $agentBin) {
  if ($env:PATH -notlike "*$agentBin*") { $env:PATH = "$agentBin;$env:PATH" }
}
$cursorBin = Join-Path $env:LOCALAPPDATA 'Programs\cursor\resources\app\bin'
if (Test-Path -LiteralPath $cursorBin) {
  if ($env:PATH -notlike "*$cursorBin*") { $env:PATH = "$cursorBin;$env:PATH" }
}
foreach ($nodeTools in @('D:\project\tools\node\node-v24.20.0-win-x64', 'Z:\tools\node\node-v24.20.0-win-x64')) {
  if (Test-Path -LiteralPath $nodeTools) {
    if ($env:PATH -notlike "*$nodeTools*") { $env:PATH = "$nodeTools;$env:PATH" }
  }
}
# Machine-local offline speech paths stay outside packaged application files.
$voiceConfigPath = Join-Path $tmp 'voice-local-stt.json'
if (Test-Path -LiteralPath $voiceConfigPath) {
  try {
    $voiceConfig = Get-Content -LiteralPath $voiceConfigPath -Raw -Encoding UTF8 | ConvertFrom-Json
    if ($voiceConfig.python -and $voiceConfig.modelRu -and
        (Test-Path -LiteralPath $voiceConfig.python -PathType Leaf) -and
        (Test-Path -LiteralPath (Join-Path $voiceConfig.modelRu 'am\final.mdl') -PathType Leaf)) {
      $env:VABES_STT_PYTHON = [string]$voiceConfig.python
      $env:VABES_STT_MODEL_RU = [string]$voiceConfig.modelRu
      Write-Host 'Локальное распознавание речи настроено.' -ForegroundColor Green
    } else {
      Write-Host 'Локальное распознавание речи: проверь пути в .tmp\voice-local-stt.json.' -ForegroundColor Yellow
    }
  } catch {
    Write-Host 'Локальное распознавание речи: ошибка чтения настроек.' -ForegroundColor Yellow
  }
}
# 3) запустить новый сервер без окна (Node 24+ через resolve-node.ps1)
$node = & (Join-Path $PSScriptRoot 'resolve-node.ps1') -Root $root -LogPath (Join-Path $tmp 'loops-monitor-start.log')
Write-Host "Node: $node ($(& $node --version))"
Start-Process -FilePath $node -ArgumentList ('"' + (Join-Path $mon 'monitor.mjs') + '"') -WorkingDirectory $mon -WindowStyle Hidden
# 4) дождаться новой версии
$ver = $null
for ($i = 0; $i -lt 40 -and -not $ver; $i++) { Start-Sleep -Milliseconds 500; try { $ver = (Invoke-RestMethod 'http://127.0.0.1:7090/api/status' -TimeoutSec 3 -UseBasicParsing).version } catch {} }
if (-not $ver) {
  Write-Host 'Табло не запустилось. Журнал сервера:' -ForegroundColor Red
  Get-Content (Join-Path $tmp 'loops-monitor-server.log') -Tail 15 -ErrorAction SilentlyContinue
  try { Stop-Transcript | Out-Null } catch {}
  if (-not $Background -and -not $NoWindow) { Read-Host 'Сфотографируй это окно и пришли архитектору. Enter — закрыть' }; exit 2
}
if ($NoWindow) {
  try { Stop-Transcript | Out-Null } catch {}
  exit 0
}
Write-Host "Табло v$ver запущено ✓  Закрой старые окна табло, если открыты." -ForegroundColor Green
if ($OpenWindow) {
  try { & (Join-Path $PSScriptRoot 'start-companion.ps1') } catch { Write-Host 'Vabes companion could not be started; dashboard remains available.' -ForegroundColor Yellow }
  Start-Process msedge -ArgumentList '--app=http://127.0.0.1:7090', '--start-maximized'
}
try { Stop-Transcript | Out-Null } catch {}
Start-Sleep -Seconds 2
