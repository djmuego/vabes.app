# Adds a "Herdr" profile to Windows Terminal (via a fragment, settings.json is not edited)
# and a desktop shortcut that opens it. Re-runnable.
$ErrorActionPreference = 'Stop'

$herdr = (Get-Command herdr -ErrorAction SilentlyContinue).Source
if (-not $herdr) { $herdr = Join-Path $env:LOCALAPPDATA 'Programs\Herdr\bin\herdr.exe' }
if (-not (Test-Path $herdr)) { Write-Host "herdr.exe not found: $herdr" -ForegroundColor Red; exit 1 }

$icon = 'D:\project\vabes.app\widget\VabesWidget.ico'

# 1. Windows Terminal fragment
$fragDir = Join-Path $env:LOCALAPPDATA 'Microsoft\Windows Terminal\Fragments\Vabes'
New-Item -ItemType Directory -Force -Path $fragDir | Out-Null
$fragment = @{
  profiles = @(@{
    name              = 'Herdr'
    commandline       = "`"$herdr`""
    startingDirectory = 'D:\project'
    icon              = $icon
    background        = '#181818'
    foreground        = '#f1efea'
    cursorColor       = '#d6c4a5'
    selectionBackground = '#333333'
    tabColor          = '#202020'
    padding           = '8'
    closeOnExit       = 'graceful'
  })
}
$fragment | ConvertTo-Json -Depth 5 | Set-Content -Encoding UTF8 (Join-Path $fragDir 'herdr.json')

# 2. Desktop shortcut -> wt.exe -p "Herdr"
$wt = (Get-Command wt.exe -ErrorAction SilentlyContinue).Source
if (-not $wt) { $wt = Join-Path $env:LOCALAPPDATA 'Microsoft\WindowsApps\wt.exe' }
$lnk = Join-Path ([Environment]::GetFolderPath('Desktop')) 'Herdr.lnk'
$sh = (New-Object -ComObject WScript.Shell).CreateShortcut($lnk)
$sh.TargetPath = $wt
$sh.Arguments = '-p "Herdr"'
$sh.WorkingDirectory = 'D:\project'
if (Test-Path $icon) { $sh.IconLocation = $icon }
$sh.Description = 'Herdr — agents (Vabes)'
$sh.Save()

Write-Host "Profile 'Herdr' added to Windows Terminal, shortcut: $lnk" -ForegroundColor Green
