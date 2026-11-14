# Installs mcp.local.json into %LOCALAPPDATA%\Vabes\config (does not overwrite existing).
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$src = Join-Path $root 'mcp.local.example.json'
$destDir = Join-Path $env:LOCALAPPDATA 'Vabes\config'
$dest = Join-Path $destDir 'mcp.local.json'
if (-not (Test-Path $src)) { throw "Missing $src" }
New-Item -ItemType Directory -Force -Path $destDir | Out-Null
if (Test-Path $dest) {
  Write-Host "OK: mcp.local.json already exists at $dest (not overwritten)."
} else {
  Copy-Item -LiteralPath $src -Destination $dest
  Write-Host "OK: created $dest"
}
Write-Host "Next: Vabes tablo -> Settings -> Connections -> Refresh stdio sessions."
