param([string]$TargetExe)
$ErrorActionPreference = 'Stop'
$framework = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319'
$compiler = Join-Path $framework 'csc.exe'
if (!$TargetExe) { $TargetExe = Join-Path $PSScriptRoot 'VabesWidget.exe' }
$source = Join-Path $PSScriptRoot 'VabesWidget.cs'
$references = @('WPF\PresentationFramework.dll','WPF\PresentationCore.dll','WPF\WindowsBase.dll','System.Xaml.dll','System.Windows.Forms.dll','System.Drawing.dll','System.Web.Extensions.dll','System.Net.Http.dll','System.Xml.dll','System.Xml.Linq.dll')
$compilerArgs = @('/nologo','/target:winexe',"/out:$TargetExe") + ($references | ForEach-Object { '/r:' + (Join-Path $framework $_) }) + @($source,(Join-Path $PSScriptRoot 'OwlAvatar.cs'),(Join-Path $PSScriptRoot 'DesktopAvatar.cs'),(Join-Path $PSScriptRoot 'OwlBridge.cs'),(Join-Path $PSScriptRoot 'DashboardWindow.cs'),(Join-Path $PSScriptRoot 'FlightAssist.cs'))
$compilerArgs += (Join-Path $PSScriptRoot 'CustomOwlSounds.cs')
$heroesDir = Join-Path $PSScriptRoot 'heroes'
$roster = Get-Content -LiteralPath (Join-Path $heroesDir 'roster.json') -Raw | ConvertFrom-Json
if (@($roster).Count -ne 9) { throw 'Expected the nine approved desktop heroes.' }
foreach ($hero in $roster) {
    $name = $hero.id + '.png'
    $compilerArgs += "/resource:$(Join-Path $heroesDir $name),hero.$name"
}
$compilerArgs += "/resource:$(Join-Path $heroesDir 'roster.json'),hero.roster.json"
$iconPath = Join-Path $PSScriptRoot 'VabesWidget.ico'
if (Test-Path -LiteralPath $iconPath) { $compilerArgs += '/win32icon:' + $iconPath }
& $compiler @compilerArgs
if ($LASTEXITCODE -ne 0) { throw 'Widget compilation failed.' }
Write-Output "Built $TargetExe"
$art = [IO.File]::ReadAllText((Join-Path $PSScriptRoot 'owl-avatar.svg'))
$js = '/* Generated from owl-avatar.svg by build-widget.ps1. */' + [Environment]::NewLine + 'globalThis.VabesOwlArt = ' + (ConvertTo-Json -InputObject $art -Compress) + ';'
[IO.File]::WriteAllText((Join-Path $PSScriptRoot 'owl-art.js'),$js,[Text.UTF8Encoding]::new($false))
