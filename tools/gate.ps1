# AUD-18C local gate: Node 24, embed check, parse test, full app suite.
param(
  [switch]$Changed
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$nodeExe = $env:VABES_NODE
if (-not $nodeExe) {
  $candidates = @(
    'D:\project\tools\node\node-v24.20.0-win-x64\node.exe',
    (Join-Path $root '..\tools\node\node-v24.20.0-win-x64\node.exe')
  )
  foreach ($c in $candidates) { if (Test-Path $c) { $nodeExe = $c; break } }
}
if (-not $nodeExe) { $nodeExe = 'node' }

$major = & $nodeExe -p "process.versions.node.split('.')[0]"
if ([int]$major -lt 24) {
  Write-Host "GATE FAIL: Node major $major; need 24"
  exit 1
}

if (-not (Test-Path (Join-Path $root 'node_modules'))) {
  Write-Host 'GATE FAIL: node_modules missing; run npm ci'
  exit 1
}

& $nodeExe (Join-Path $root 'tools\check-embeds.mjs')
if ($LASTEXITCODE -ne 0) { Write-Host 'GATE FAIL: check-embeds'; exit $LASTEXITCODE }

Push-Location (Join-Path $root 'app')
& $nodeExe --test lib/index-main-script-parse.test.mjs
if ($LASTEXITCODE -ne 0) { Pop-Location; Write-Host 'GATE FAIL: index-main-script-parse'; exit $LASTEXITCODE }

$tapOut = Join-Path $root '.tmp\gate-app-suite.tap'
& $nodeExe --test --test-reporter=tap *> $tapOut
$tapText = Get-Content $tapOut -Raw
Pop-Location

$failMatch = [regex]::Match($tapText, '# fail (\d+)')
$fails = if ($failMatch.Success) { [int]$failMatch.Groups[1].Value } else { 999 }
$passMatch = [regex]::Match($tapText, '# pass (\d+)')
$pass = if ($passMatch.Success) { [int]$passMatch.Groups[1].Value } else { 0 }
$testsMatch = [regex]::Match($tapText, '# tests (\d+)')
$tests = if ($testsMatch.Success) { [int]$testsMatch.Groups[1].Value } else { 0 }

$head = (git -C $root rev-parse HEAD 2>$null)
$gateLast = @{
  at = (Get-Date).ToString('o')
  commit = $head
  tests = $tests
  pass = $pass
  fail = $fails
  changedMode = [bool]$Changed
} | ConvertTo-Json -Compress
$gateDir = Join-Path $root '.tmp'
New-Item -ItemType Directory -Force -Path $gateDir | Out-Null
Set-Content -Path (Join-Path $gateDir 'gate-last.json') -Value $gateLast -Encoding utf8

if ($fails -gt 0) {
  Write-Host "GATE FAIL: app suite $pass/$tests pass, $fails fail (see .tmp/gate-app-suite.tap)"
  exit 1
}

$changelog = Join-Path $root 'CHANGELOG.md'
$appDiff = git -C $root diff --name-only HEAD -- app/ 2>$null
if ($appDiff -and -not (Test-Path $changelog)) {
  Write-Warning 'GATE WARN: app/ changes without CHANGELOG.md (AUD-18 item 6)'
}

Write-Host "GATE PASS: $pass tests, 0 fail"
exit 0