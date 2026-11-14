# Rebuild the local Vabes MCP Bundle without touching the running board.
$ErrorActionPreference = 'Stop'
$mcpDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$dist = Join-Path $mcpDir 'dist'
$stage = Join-Path $dist 'vabes-mcp-stage'
$zip = Join-Path $dist 'vabes-mcp-1.2.0.zip'
$bundle = Join-Path $dist 'vabes-mcp-1.2.0.mcpb'
$backup = Join-Path $dist 'vabes-mcp-1.2.0.previous.mcpb'
$resolvedDist = [IO.Path]::GetFullPath($dist)
foreach ($target in @($stage, $zip, $bundle, $backup)) {
  if (-not [IO.Path]::GetFullPath($target).StartsWith($resolvedDist + [IO.Path]::DirectorySeparatorChar, [StringComparison]::OrdinalIgnoreCase)) {
    throw 'Bundle path outside MCP dist'
  }
}
& node (Join-Path $mcpDir 'build-bundle.mjs')
if ($LASTEXITCODE -ne 0) { throw 'MCP bundle staging failed' }
& node (Join-Path $mcpDir 'verify-bundle.mjs')
if ($LASTEXITCODE -ne 0) { throw 'MCP bundle verification failed' }
$mcpbCli = Get-Command mcpb -ErrorAction SilentlyContinue
if ($mcpbCli) {
  & mcpb validate (Join-Path $stage 'manifest.json')
  if ($LASTEXITCODE -ne 0) { throw 'Official MCPB manifest validation failed' }
}
if (Test-Path -LiteralPath $zip) { Remove-Item -LiteralPath $zip }
Compress-Archive -Path (Join-Path $stage '*') -DestinationPath $zip -CompressionLevel Optimal
if (Test-Path -LiteralPath $bundle) { Copy-Item -LiteralPath $bundle -Destination $backup -Force }
Move-Item -LiteralPath $zip -Destination $bundle -Force
Write-Host "MCPB ready: $bundle"
