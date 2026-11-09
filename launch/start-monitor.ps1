# vabes.app — запуск табло (архитектор 31.10): порядок в _ПУЛЬТ, ярлык на рабочем столе, перезапуск сервера без окна, проверка версии, окно табло.
# Папка продукта — родитель launch\ (канон D:\project\vabes.app; app\ — код, .tmp\ — журналы). Скрипт от имени папки не зависит.
param([switch]$Background)

$ErrorActionPreference = 'Continue'
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding($false)
$root = Split-Path -Parent $PSScriptRoot; $mon = Join-Path $root 'app'; $P = 'D:\project\_ПУЛЬТ'   # 01.11: папка продукта = родитель launch\ (переименование папки ничего не ломает)
$tmp = Join-Path $root '.tmp'; New-Item -ItemType Directory -Force -Path $tmp | Out-Null
try { Start-Transcript -Path (Join-Path $tmp 'loops-monitor-start.log') -Force | Out-Null } catch {}
Write-Host "Табло циклов — запуск $(Get-Date -Format 'dd.MM HH:mm:ss')" -ForegroundColor Cyan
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
# 2) остановить старые серверы табло (только наш monitor.mjs) и всё, что держит порт 7090 из node
$old = @(Get-CimInstance Win32_Process -Filter "Name='node.exe'" -ErrorAction SilentlyContinue | Where-Object { $_.CommandLine -like '*loops-monitor*monitor.mjs*' -or $_.CommandLine -like '*\app\monitor.mjs*' })
foreach ($p in $old) { Stop-Process -Id $p.ProcessId -Force -ErrorAction SilentlyContinue }
if ($old.Count) { Write-Host "Остановлен старый сервер табло: $($old.Count)" -ForegroundColor Yellow; Start-Sleep -Milliseconds 800 }
try { $busy = @(Get-NetTCPConnection -LocalPort 7090 -State Listen -ErrorAction Stop) } catch { $busy = @() }
foreach ($b in $busy) { $bp = Get-Process -Id $b.OwningProcess -ErrorAction SilentlyContinue; if ($bp -and $bp.ProcessName -eq 'node') { Write-Host "Порт 7090 держал node (PID $($bp.Id)) — останавливаю" -ForegroundColor Yellow; Stop-Process -Id $bp.Id -Force; Start-Sleep -Milliseconds 800 } elseif ($bp) { Write-Host "Порт 7090 занят программой $($bp.ProcessName) (PID $($bp.Id)) — закрой её" -ForegroundColor Red } }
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
# 3) запустить новый сервер без окна (Node Луны v22 — проверенная версия; иначе node из PATH)
$node = $null
foreach ($c in @((Join-Path $root 'node\node.exe'), 'D:\project\AI-Assistant-Luna\tools\node-v22.14.0-win-x64\node.exe', 'D:\project\tools\node\node-v24.20.0-win-x64\node.exe')) { if (-not $node -and (Test-Path $c)) { $node = $c } }
if (-not $node) { $node = (Get-Command node -ErrorAction SilentlyContinue).Source }
Write-Host "Node: $node ($(& $node --version))"
Start-Process -FilePath $node -ArgumentList ('"' + (Join-Path $mon 'monitor.mjs') + '"') -WorkingDirectory $mon -WindowStyle Hidden
# 4) дождаться новой версии
$ver = $null
for ($i = 0; $i -lt 40 -and -not $ver; $i++) { Start-Sleep -Milliseconds 500; try { $ver = (Invoke-RestMethod 'http://127.0.0.1:7090/api/status' -TimeoutSec 3 -UseBasicParsing).version } catch {} }
if (-not $ver) {
  Write-Host 'Табло не запустилось. Журнал сервера:' -ForegroundColor Red
  Get-Content (Join-Path $tmp 'loops-monitor-server.log') -Tail 15 -ErrorAction SilentlyContinue
  try { Stop-Transcript | Out-Null } catch {}
  if (-not $Background) { Read-Host 'Сфотографируй это окно и пришли архитектору. Enter — закрыть' }; exit 2
}
Write-Host "Табло v$ver запущено ✓  Закрой старые окна табло, если открыты." -ForegroundColor Green
try { & (Join-Path $PSScriptRoot 'start-companion.ps1') } catch { Write-Host 'Vabes companion could not be started; dashboard remains available.' -ForegroundColor Yellow }
Start-Process msedge -ArgumentList '--app=http://127.0.0.1:7090', '--start-maximized'
try { Stop-Transcript | Out-Null } catch {}
Start-Sleep -Seconds 2
