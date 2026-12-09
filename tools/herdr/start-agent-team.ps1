# Opens one Herdr workspace for a project with a tab per agent and starts each installed agent.
# Usage: start-agent-team.ps1 -Project D:\project\akvigor.com [-Agents claude,codex,...]
# Agents that are not installed get a tab with a note instead of a failing command.
param(
  [Parameter(Mandatory = $true)][string]$Project,
  [string[]]$Agents = @('claude', 'codex', 'cursor', 'hermes', 'antigravity', 'grok')
)
$ErrorActionPreference = 'Stop'
if (-not (Test-Path $Project)) { Write-Host "Project folder not found: $Project" -ForegroundColor Red; exit 1 }
if (-not (Get-Command herdr -ErrorAction SilentlyContinue)) { Write-Host 'herdr not on PATH' -ForegroundColor Red; exit 1 }

# Executable candidates per agent. Antigravity IDE launcher ("antigravity") is deliberately excluded: it opens a GUI window.
$candidates = @{
  claude      = @('claude')
  codex       = @('codex')
  cursor      = @('cursor-agent')
  hermes      = @('hermes')
  antigravity = @('antigravity-cli', 'agy')
  grok        = @('grok')
}

function Invoke-Herdr([string[]]$argv) {
  $out = & herdr @argv 2>&1 | Out-String
  if ($LASTEXITCODE -ne 0) { throw "herdr $($argv -join ' ') failed: $out" }
  return ($out | ConvertFrom-Json)
}

$label = Split-Path $Project -Leaf
$ws = Invoke-Herdr @('workspace', 'create', '--cwd', $Project, '--label', $label, '--focus')
$wsId = $ws.result.workspace.workspace_id
$firstPane = $ws.result.root_pane.pane_id

$report = @()
$i = 0
foreach ($a in $Agents) {
  $exe = $null
  foreach ($c in $candidates[$a]) { if (Get-Command $c -ErrorAction SilentlyContinue) { $exe = $c; break } }
  if ($i -eq 0) {
    $pane = $firstPane
  } else {
    $tab = Invoke-Herdr @('tab', 'create', '--workspace', $wsId, '--cwd', $Project, '--label', $a, '--no-focus')
    $pane = $tab.result.root_pane.pane_id
    if (-not $pane) { $pane = $tab.result.pane.pane_id }
    if (-not $pane) { Write-Host "Cannot read pane id from: $($tab | ConvertTo-Json -Depth 6 -Compress)" -ForegroundColor Red; exit 1 }
  }
  if ($exe) {
    Invoke-Herdr @('pane', 'run', $pane, $exe) | Out-Null
    $report += [pscustomobject]@{ Agent = $a; Status = "started ($exe)" }
  } else {
    Invoke-Herdr @('pane', 'run', $pane, "Write-Host '$a is not installed or not on PATH' -ForegroundColor Yellow") | Out-Null
    $report += [pscustomobject]@{ Agent = $a; Status = 'NOT FOUND' }
  }
  $i++
}
$report | Format-Table -AutoSize
