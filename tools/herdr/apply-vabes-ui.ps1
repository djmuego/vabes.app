# Applies vabes-ui.toml (HERDR-CHAT-1) to Herdr's config: backup first, keeps the owner's own keys, then reloads Herdr.
param([string]$ConfigPath = (Join-Path $env:APPDATA 'herdr\config.toml'), [switch]$NoReload)
$ErrorActionPreference = 'Stop'
$ui = Get-Content (Join-Path $PSScriptRoot 'vabes-ui.toml') -Raw -Encoding UTF8
$text = ''
if (Test-Path $ConfigPath) {
  $backup = "$ConfigPath.bak-$(Get-Date -f yyyyMMdd-HHmmss)"
  Copy-Item $ConfigPath $backup
  Write-Host "Копия настроек: $backup"
  $text = Get-Content $ConfigPath -Raw -Encoding UTF8
  if ($text -match '(?m)^\s*\[ui\.sidebar\.(agents|spaces)\]') {
    Write-Host 'В config.toml уже есть [ui.sidebar.agents] или [ui.sidebar.spaces]. Перенесите строки из vabes-ui.toml вручную — файл не изменён.' -ForegroundColor Yellow
    exit 1
  }
} else {
  New-Item -ItemType Directory -Force -Path (Split-Path $ConfigPath) | Out-Null
}
# Keys under [ui]: added only when the owner has not set them; the [ui] section is created when missing.
$keys = @()
if ($text -notmatch '(?m)^\s*status_indicators\s*=') { $keys += 'status_indicators = "symbols"' }
if ($text -notmatch '(?m)^\s*agent_panel_sort\s*=') { $keys += 'agent_panel_sort = "spaces"' }
if ($keys.Count) {
  $block = ($keys -join "`r`n")
  if ($text -match '(?m)^\s*\[ui\]\s*$') { $text = [regex]::Replace($text, '(?m)^(\s*\[ui\]\s*)$', "`$1`r`n$block", 1) }
  else { $text = ($text.TrimEnd() + "`r`n`r`n[ui]`r`n$block`r`n").TrimStart() }
}
$text = ($text.TrimEnd() + "`r`n`r`n" + $ui.Trim() + "`r`n").TrimStart()
[IO.File]::WriteAllText($ConfigPath, $text, (New-Object Text.UTF8Encoding $false))
Write-Host 'Оформление Vabes для Herdr записано.' -ForegroundColor Green
if (-not $NoReload) { herdr server reload-config }
