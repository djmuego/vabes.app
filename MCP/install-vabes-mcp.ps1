# Register the Vabes MCP server with local AI clients (owner-run; -WhatIf prints only).
param(
  [ValidateSet('claude', 'codex', 'cursor', 'claude-desktop')][string]$Client,
  [switch]$WhatIf,
  [switch]$Remove
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$repoRoot = Split-Path -Parent $root
$serverEntry = Join-Path $repoRoot 'MCP\server.mjs'
$nodeCmd = Get-Command node -ErrorAction SilentlyContinue
$node = if ($nodeCmd) { $nodeCmd.Source } else { $null }
if (-not $node) { $node = Join-Path $repoRoot '..\tools\node\node-v24.20.0-win-x64\node.exe' }

function Plan-Line([string]$Text) { Write-Output $Text }

if (-not $Client) {
  Plan-Line 'Usage: install-vabes-mcp.ps1 -Client claude|codex|cursor|claude-desktop [-WhatIf] [-Remove]'
  exit 0
}

$entry = "$node $serverEntry"
$target = switch ($Client) {
  'claude' { "$env:USERPROFILE\.claude.json (mcpServers.vabes)" }
  'codex' { 'codex mcp registry (vabes)' }
  'cursor' { "$env:USERPROFILE\.cursor\mcp.json (mcpServers.vabes)" }
  'claude-desktop' { 'Claude Desktop MCP config (vabes bundle)' }
}

if ($WhatIf) {
  Plan-Line "Would register Vabes MCP as name=vabes for client=$Client"
  Plan-Line "Target: $target"
  Plan-Line "Entry: $entry"
  if ($Remove) { Plan-Line 'Action: remove the vabes entry only' }
  else { Plan-Line 'Action: add or update the vabes entry' }
  exit 0
}

if ($Remove) {
  Write-Host "Remove is owner-present: delete only the vabes MCP entry at $target (not automated in this slice)."
  exit 0
}

# Legacy: copy example config when no -Client-specific automation is requested.
$src = Join-Path $root 'mcp.local.example.json'
$destDir = Join-Path $env:LOCALAPPDATA 'Vabes\config'
$dest = Join-Path $destDir 'mcp.local.json'
if (-not (Test-Path $src)) { throw "Missing $src" }
New-Item -ItemType Directory -Force -Path $destDir | Out-Null
if (Test-Path $dest) {
  Write-Host "OK: mcp.local.json already exists at $dest (not overwritten)."
} else {
  Copy-Item -LiteralPath $src -Destination $dest
  Write-Host "OK: created $dest"
}
Write-Host "Next: Vabes tablo -> Settings -> Connections -> Refresh stdio sessions."
Write-Host "For $Client registration run this script with -WhatIf first, then follow MCP/README.md."