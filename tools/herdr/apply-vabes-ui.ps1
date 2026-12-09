# Applies vabes-ui.toml (HERDR-CHAT-1) to Herdr's config: checks first, then a backup, keeps the owner's own keys, then reloads Herdr.
param([string]$ConfigPath = (Join-Path $env:APPDATA 'herdr\config.toml'), [switch]$NoReload)
$ErrorActionPreference = 'Stop'
$ui = Get-Content (Join-Path $PSScriptRoot 'vabes-ui.toml') -Raw -Encoding UTF8
$text = ''
if (Test-Path $ConfigPath) { $text = [string](Get-Content $ConfigPath -Raw -Encoding UTF8) }
if ($null -eq $text) { $text = '' }  # an empty config.toml reads as null
if ($text -match '(?m)^\s*\[ui\.sidebar\.(agents|spaces)\]') {
  Write-Host 'В config.toml уже есть [ui.sidebar.agents] или [ui.sidebar.spaces] (возможно, оформление уже применено). Файл не изменён.' -ForegroundColor Yellow
  exit 1
}
if (Test-Path $ConfigPath) {
  $backup = "$ConfigPath.bak-$(Get-Date -f yyyyMMdd-HHmmss)"
  Copy-Item $ConfigPath $backup
  Write-Host "Копия настроек: $backup"
} else {
  New-Item -ItemType Directory -Force -Path (Split-Path $ConfigPath) | Out-Null
}
$nl = if ($text -match "`r`n") { "`r`n" } else { "`n" }  # keep the file's own line endings
# Keys under [ui]: added only when the owner has not set them. A root-level dotted ui.* key means [ui] must not be created.
$keys = @()
if ($text -notmatch '(?m)^\s*(ui\.)?status_indicators\s*=') { $keys += 'status_indicators = "symbols"' }
if ($text -notmatch '(?m)^\s*(ui\.)?agent_panel_sort\s*=') { $keys += 'agent_panel_sort = "spaces"' }
$header = [regex]'(?m)^[ \t]*\[ui\][ \t]*(?=\r?$)'
if ($keys.Count -and $text -notmatch '(?m)^\s*ui\.') {
  $block = ($keys -join $nl)
  if ($header.IsMatch($text)) { $text = $header.Replace($text, { param($m) $m.Value + $nl + $block }, 1) }
  else { $text = ($text.TrimEnd() + $nl + $nl + '[ui]' + $nl + $block + $nl).TrimStart() }
}
$text = ($text.TrimEnd() + $nl + $nl + ($ui.Trim() -replace "\r?\n", $nl) + $nl).TrimStart()
[IO.File]::WriteAllText($ConfigPath, $text, (New-Object Text.UTF8Encoding $false))
Write-Host 'Оформление Vabes для Herdr записано.' -ForegroundColor Green
if (-not $NoReload) { herdr server reload-config }
