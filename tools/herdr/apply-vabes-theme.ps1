# Applies the Vabes theme to Herdr. Backs up config.toml first; never overwrites existing [theme]/[ui].
$cfgDir = Join-Path $env:APPDATA 'herdr'
$cfg    = Join-Path $cfgDir 'config.toml'
$theme  = Join-Path $PSScriptRoot 'vabes-theme.toml'
New-Item -ItemType Directory -Force -Path $cfgDir | Out-Null
if (Test-Path $cfg) {
  Copy-Item $cfg "$cfg.bak-$(Get-Date -f yyyyMMdd-HHmm)"
  $text = Get-Content $cfg -Raw
  if ($text -match '(?m)^\[(theme|ui)\]') {
    Write-Host 'config.toml already has [theme] or [ui]. Merge keys from vabes-theme.toml by hand (backup saved).' -ForegroundColor Yellow
    exit 1
  }
  Add-Content -Path $cfg -Value ("`r`n" + (Get-Content $theme -Raw))
} else {
  Copy-Item $theme $cfg
}
herdr server reload-config
Write-Host 'Vabes theme applied.' -ForegroundColor Green
