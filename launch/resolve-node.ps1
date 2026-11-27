# Resolve a Node 24+ executable for Vabes launch scripts. Logs to .tmp\loops-monitor-start.log
param(
  [string]$Root = (Split-Path -Parent $PSScriptRoot),
  [string]$LogPath = (Join-Path (Split-Path -Parent $PSScriptRoot) '.tmp\loops-monitor-start.log')
)

function Write-ResolveLog([string]$Message) {
  try {
    $dir = Split-Path -Parent $LogPath
    if ($dir) { New-Item -ItemType Directory -Force -Path $dir | Out-Null }
    Add-Content -Path $LogPath -Value ("$(Get-Date -Format s) resolve-node: $Message") -Encoding UTF8
  } catch {}
}

function Test-NodeMajorAtLeast24([string]$NodePath) {
  try {
    $version = & $NodePath --version 2>$null
    if (-not $version) { return $false }
    $version = $version.Trim().TrimStart('v')
    $major = [int]($version -split '\.')[0]
    return $major -ge 24
  } catch { return $false }
}

. (Join-Path $PSScriptRoot 'lanes-runtime.ps1')
Import-VabesLanesRuntimeEnv -Root $Root

$candidates = @((Join-Path $Root 'node\node.exe'))
$extra = $env:VABES_TOOL_DIRS
if ($extra) {
  foreach ($part in $extra.Split(';')) {
    $dir = $part.Trim()
    if (-not $dir) { continue }
    $candidates += (Join-Path $dir 'node.exe')
  }
}

$chosen = $null
foreach ($c in $candidates) {
  if (-not (Test-Path -LiteralPath $c)) { continue }
  if (Test-NodeMajorAtLeast24 $c) { $chosen = $c; break }
  Write-ResolveLog "skip $c (Node major below 24)"
}

if (-not $chosen) {
  $pathNode = (Get-Command node -ErrorAction SilentlyContinue).Source
  if ($pathNode -and (Test-Path -LiteralPath $pathNode) -and (Test-NodeMajorAtLeast24 $pathNode)) {
    $chosen = $pathNode
  }
}

if (-not $chosen) {
  Write-ResolveLog 'no Node 24+ executable found'
  throw 'Node 24 or newer is required to run the Vabes board.'
}

$ver = & $chosen --version
Write-ResolveLog "chosen=$chosen version=$ver"
Write-Output $chosen