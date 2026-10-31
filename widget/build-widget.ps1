$ErrorActionPreference = 'Stop'
$framework = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319'
$compiler = Join-Path $framework 'csc.exe'
$targetExe = Join-Path $PSScriptRoot 'VabesWidget.exe'
$source = Join-Path $PSScriptRoot 'VabesWidget.cs'
$references = @('WPF\PresentationFramework.dll','WPF\PresentationCore.dll','WPF\WindowsBase.dll','System.Xaml.dll','System.Windows.Forms.dll','System.Drawing.dll','System.Web.Extensions.dll','System.Net.Http.dll','System.Xml.dll','System.Xml.Linq.dll')
$compilerArgs = @('/nologo','/target:winexe',"/out:$targetExe") + ($references | ForEach-Object { '/r:' + (Join-Path $framework $_) }) + @($source,(Join-Path $PSScriptRoot 'OwlAvatar.cs'),(Join-Path $PSScriptRoot 'OwlBridge.cs'),(Join-Path $PSScriptRoot 'DashboardWindow.cs'),(Join-Path $PSScriptRoot 'FlightAssist.cs'))
$compilerArgs += (Join-Path $PSScriptRoot 'CustomOwlSounds.cs')
$compilerArgs += (Join-Path $PSScriptRoot 'OwlFlightMotion.cs')
$iconPath = Join-Path $PSScriptRoot 'VabesWidget.ico'
if (Test-Path -LiteralPath $iconPath) { $compilerArgs += '/win32icon:' + $iconPath }
& $compiler @compilerArgs
if ($LASTEXITCODE -ne 0) { throw 'Widget compilation failed.' }
Write-Output "Built $targetExe"
$art = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'owl-avatar.svg') -Raw
$js = '/* Generated from owl-avatar.svg by build-widget.ps1. */' + [Environment]::NewLine + 'globalThis.VabesOwlArt = ' + (ConvertTo-Json -InputObject $art -Compress) + ';'
[IO.File]::WriteAllText((Join-Path $PSScriptRoot 'owl-art.js'),$js,[Text.UTF8Encoding]::new($false))
