$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
$companion = Join-Path $projectRoot 'widget\VabesWidget.exe'
if (!(Test-Path -LiteralPath $companion)) { return }
$running = @(Get-Process VabesWidget -ErrorAction SilentlyContinue | Where-Object { $_.Path -eq $companion })
if (!$running.Count) { Start-Process -FilePath $companion -WorkingDirectory (Split-Path -Parent $companion) }
