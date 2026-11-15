$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem
$projectRoot = Split-Path -Parent $PSScriptRoot
$output = Join-Path $projectRoot 'dist'
New-Item -ItemType Directory -Force -Path $output | Out-Null
$paths = @(Get-ChildItem -LiteralPath $PSScriptRoot -File | Where-Object Extension -ne '.zip')
foreach ($folder in @('brand\fonts','brand\mascot\owl-v02')) { $paths += @(Get-ChildItem -LiteralPath (Join-Path $projectRoot $folder) -File) }
foreach ($name in @('brand\exports\mark-champagne-64.png','brand\logos\logo-platinum.svg')) { $paths += Get-Item -LiteralPath (Join-Path $projectRoot $name) }
$paths += @(Get-ChildItem -LiteralPath (Join-Path $PSScriptRoot 'heroes') -File)
$paths += @(Get-ChildItem -LiteralPath (Join-Path $PSScriptRoot 'sounds') -File | Where-Object { $_.Name -in @('alert.wav','event.wav','attention.wav','success.wav','flight.wav','bank-catalog.json','manifest.json','README.md') })
$paths += @(Get-ChildItem -LiteralPath (Join-Path $PSScriptRoot 'sounds\library') -File -Filter '*.wav')
$archivePath = Join-Path $output 'vabes-owl-companion.zip'
$stream = [IO.File]::Open($archivePath,[IO.FileMode]::Create)
$archive = [IO.Compression.ZipArchive]::new($stream,[IO.Compression.ZipArchiveMode]::Create)
try {
    foreach ($file in $paths) {
        $prefix = $projectRoot.TrimEnd('\','/') + [IO.Path]::DirectorySeparatorChar
        if (-not $file.FullName.StartsWith($prefix,[StringComparison]::OrdinalIgnoreCase)) { throw 'Package source escaped the project directory.' }
        $relative = $file.FullName.Substring($prefix.Length).Replace('\','/')
        [IO.Compression.ZipFileExtensions]::CreateEntryFromFile($archive,$file.FullName,$relative,[IO.Compression.CompressionLevel]::Optimal) | Out-Null
    }
} finally { $archive.Dispose(); $stream.Dispose() }
Write-Output "Packaged $archivePath"
