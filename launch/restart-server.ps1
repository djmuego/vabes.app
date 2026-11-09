# vabes.app — перезапуск сервера табло без окон (главный архитектор 01.11): останавливает старый node с monitor.mjs, поднимает новый, ждёт /api/status.
# Не открывает Edge и не трогает компаньона — для обновления сервера из кнопки/скрипта. Полный запуск с окном — start-monitor.ps1.
$ErrorActionPreference = 'Continue'
$root = Split-Path -Parent $PSScriptRoot; $mon = Join-Path $root 'app'; $tmp = Join-Path $root '.tmp'
New-Item -ItemType Directory -Force -Path $tmp | Out-Null
$log = Join-Path $tmp 'loops-monitor-start.log'
function L($m) { try { Add-Content -Path $log -Value ("$(Get-Date -Format s) restart-server: $m") } catch {} }
$old = @(Get-CimInstance Win32_Process -Filter "Name='node.exe'" -ErrorAction SilentlyContinue | Where-Object { $_.CommandLine -like '*monitor.mjs*' })
foreach ($p in $old) { Stop-Process -Id $p.ProcessId -Force -ErrorAction SilentlyContinue }
if ($old.Count) { L "stopped old server(s): $($old.Count)"; Start-Sleep -Milliseconds 1200 }
$node = $null
foreach ($c in @((Join-Path $root 'node\node.exe'), 'D:\project\AI-Assistant-Luna\tools\node-v22.14.0-win-x64\node.exe', 'D:\project\tools\node\node-v24.20.0-win-x64\node.exe')) { if (-not $node -and (Test-Path $c)) { $node = $c } }
if (-not $node) { $node = (Get-Command node -ErrorAction SilentlyContinue).Source }
$agentBin = Join-Path $env:LOCALAPPDATA 'cursor-agent'
if (Test-Path -LiteralPath $agentBin) {
  if ($env:PATH -notlike "*$agentBin*") { $env:PATH = "$agentBin;$env:PATH" }
}
$cursorBin = Join-Path $env:LOCALAPPDATA 'Programs\cursor\resources\app\bin'
if (Test-Path -LiteralPath $cursorBin) {
  if ($env:PATH -notlike "*$cursorBin*") { $env:PATH = "$cursorBin;$env:PATH" }
}
foreach ($codexBin in @(
  'D:\project\tools\node\node-v24.20.0-win-x64',
  'Z:\tools\node\node-v24.20.0-win-x64'
)) {
  if (Test-Path -LiteralPath $codexBin) {
    if ($env:PATH -notlike "*$codexBin*") { $env:PATH = "$codexBin;$env:PATH" }
  }
}
Start-Process -FilePath $node -ArgumentList ('"' + (Join-Path $mon 'monitor.mjs') + '"') -WorkingDirectory $mon -WindowStyle Hidden
$ver = $null
for ($i = 0; $i -lt 40 -and -not $ver; $i++) { Start-Sleep -Milliseconds 500; try { $ver = (Invoke-RestMethod 'http://127.0.0.1:7090/api/status' -TimeoutSec 3 -UseBasicParsing).version } catch {} }
L "node=$node version=$ver"
