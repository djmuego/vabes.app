$ErrorActionPreference = 'Stop'
$siteRoot = $PSScriptRoot
$projectRoot = Split-Path -Parent $siteRoot
$target = Join-Path $siteRoot 'dist'
& (Join-Path $projectRoot 'widget\package-widget.ps1')
New-Item -ItemType Directory -Force -Path (Join-Path $target 'assets') | Out-Null
foreach ($name in @('index.html','styles.css','site.js')) { Copy-Item -LiteralPath (Join-Path $siteRoot $name) -Destination $target -Force }
foreach ($name in @('owl-art.js','vabes-owl.js')) { Copy-Item -LiteralPath (Join-Path $projectRoot ('widget\' + $name)) -Destination (Join-Path $target 'assets') -Force }
Copy-Item -LiteralPath (Join-Path $projectRoot 'brand\logos\logo-platinum.svg') -Destination (Join-Path $target 'assets\logo.svg') -Force
Copy-Item -LiteralPath (Join-Path $projectRoot 'brand\logos\mark-platinum.svg') -Destination (Join-Path $target 'assets\mark.svg') -Force
Copy-Item -LiteralPath (Join-Path $siteRoot 'favicon.svg') -Destination (Join-Path $target 'assets\favicon.svg') -Force
foreach ($name in @('inter-latin-wght-normal.woff2','inter-cyrillic-wght-normal.woff2')) { Copy-Item -LiteralPath (Join-Path $projectRoot ('brand\fonts\' + $name)) -Destination (Join-Path $target 'assets') -Force }
Copy-Item -LiteralPath (Join-Path $projectRoot 'brand\fonts\LICENSE.txt') -Destination (Join-Path $target 'assets') -Force
New-Item -ItemType Directory -Force -Path (Join-Path $target 'downloads'),(Join-Path $target 'media\portfolio') | Out-Null
Copy-Item -LiteralPath (Join-Path $projectRoot 'dist\vabes-owl-companion.zip') -Destination (Join-Path $target 'downloads') -Force
Get-ChildItem -LiteralPath (Join-Path $projectRoot 'brand\portfolio-webmoon') -File | Where-Object { $_.Extension -eq '.png' -or $_.Name -in @('article-ru.md','README.md') } | Copy-Item -Destination (Join-Path $target 'media\portfolio') -Force
# Content versions keep newly published scripts and downloads fresh in browsers.
$builtIndex = Join-Path $target 'index.html'
$builtHtml = [IO.File]::ReadAllText($builtIndex)
foreach ($asset in @('styles.css','site.js','assets/owl-art.js','assets/vabes-owl.js','assets/logo.svg','assets/favicon.svg','downloads/vabes-owl-companion.zip')) {
    $assetFile = Join-Path $target $asset
    $version = (Get-FileHash -LiteralPath $assetFile -Algorithm SHA256).Hash.Substring(0,12).ToLowerInvariant()
    $assetPattern = '((?:src|href)=")' + [regex]::Escape($asset) + '(?:\?[^"\s]*)?"'
    $replacement = '${1}' + $asset + '?v=' + $version + '"'
    $builtHtml = [regex]::Replace($builtHtml,$assetPattern,$replacement)
}
[IO.File]::WriteAllText($builtIndex,$builtHtml,[Text.UTF8Encoding]::new($false))
Write-Output "Built $target"
