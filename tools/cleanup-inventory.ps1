# Read-only cleanup inventory for agent worktrees (AUD-17A). PowerShell 5.1; deletes nothing.
param(
  [string]$RepoRoot = 'D:\project\vabes.app',
  [string]$BaselineBranch = 'baseline/primary-20261111-1532',
  [string]$BoardPath = '',
  [string]$NodeExe = 'D:\project\tools\node\node-v24.20.0-win-x64\node.exe'
)
$ErrorActionPreference = 'SilentlyContinue'
$started = Get-Date
$script:RepoRoot = $RepoRoot
$script:BaselineBranch = $BaselineBranch
$script:BaselineSha = $null
if (-not $BoardPath) { $BoardPath = Join-Path $RepoRoot 'BOARD.md' }
$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$repoForScript = Split-Path -Parent $scriptDir
$classifyCli = Join-Path $repoForScript 'tools\cleanup-inventory-classify-cli.mjs'
if (-not (Test-Path -LiteralPath $classifyCli)) {
  $classifyCli = Join-Path $scriptDir 'cleanup-inventory-classify-cli.mjs'
}
$nullDir = Join-Path $env:TEMP 'cleanup-inventory-null'
$fiveDaysAgo = (Get-Date).AddDays(-5)

function Get-SizeGB([string]$p) {
  if (-not (Test-Path -LiteralPath $p)) { return 0 }
  $out = & robocopy $p $nullDir /L /S /XJ /NFL /NDL /NJH /BYTES /R:0 /W:0 2>$null
  $nums = @($out | Where-Object { $_ -match '^\s*\S+\s*:\s*(\d+)\s+(\d+)' } | ForEach-Object { [double]([regex]::Match($_, ':\s*(\d+)').Groups[1].Value) })
  if ($nums.Count -ge 3) { return [math]::Round($nums[2] / 1GB, 3) }
  return 0
}

function Invoke-GitLines {
  param([string[]]$GitArgs)
  $all = @('-C', $RepoRoot, '--no-optional-locks') + $GitArgs
  @(& git @all 2>$null) | ForEach-Object { [string]$_ }
}

function Invoke-GitOk {
  param([string[]]$GitArgs)
  $all = @('-C', $RepoRoot, '--no-optional-locks') + $GitArgs
  & git @all 2>$null | Out-Null
  return ($LASTEXITCODE -eq 0)
}

function Test-TipPreserved([string]$sha) {
  if (-not $sha) { return $false }
  if ($script:BaselineSha -and $sha -eq $script:BaselineSha) { return $true }
  if (Invoke-GitOk @('merge-base', '--is-ancestor', $sha, $script:BaselineBranch)) { return $true }
  $remote = Invoke-GitLines @('branch', '-r', '--contains', $sha)
  if ($remote) {
    foreach ($line in $remote) {
      if ($line -match 'origin/') { return $true }
    }
  }
  return $false
}

function Invoke-BatchClassify($batchObj, [string]$classifyCli, [string]$node) {
  $json = $batchObj | ConvertTo-Json -Depth 8 -Compress
  if (-not $json) {
    Write-Error 'Classifier input JSON is empty.'
    exit 3
  }
  $psi = New-Object System.Diagnostics.ProcessStartInfo
  $psi.FileName = $node
  $psi.Arguments = ('"' + $classifyCli + '"')
  $psi.RedirectStandardInput = $true
  $psi.RedirectStandardOutput = $true
  $psi.RedirectStandardError = $false
  $psi.UseShellExecute = $false
  $p = [System.Diagnostics.Process]::Start($psi)
  $stdin = New-Object System.IO.StreamWriter($p.StandardInput.BaseStream, (New-Object System.Text.UTF8Encoding $false))
  $stdin.Write($json)
  $stdin.Flush()
  $stdin.Close()
  $out = $p.StandardOutput.ReadToEnd().Trim()
  $err = ''
  if (-not $p.WaitForExit(180000)) {
    try { $p.Kill() } catch {}
    Write-Error "Classifier timed out after 180s: $err"
    exit 3
  }
  if ($p.ExitCode -ne 0 -or -not $out) {
    Write-Error "Classifier failed (exit $($p.ExitCode)): $err"
    exit 3
  }
  $list = New-Object System.Collections.ArrayList
  foreach ($line in ($out -split "`r?`n")) {
    $trim = $line.Trim()
    if (-not $trim) { continue }
    [void]$list.Add(($trim | ConvertFrom-Json))
  }
  return $list.ToArray()
}

$sinceMs = [DateTimeOffset]::new($fiveDaysAgo).ToUnixTimeMilliseconds()
$baseLines = Invoke-GitLines @('rev-parse', $BaselineBranch)
if ($baseLines.Count -gt 0) { $script:BaselineSha = $baseLines[0].Trim() }
$primaryLines = Invoke-GitLines @('rev-parse', '--show-toplevel')
$primaryPath = if ($primaryLines.Count -gt 0) { $primaryLines[0] } else { $RepoRoot }
$rows = @()
$cur = $null
foreach ($ln in (Invoke-GitLines @('worktree', 'list', '--porcelain'))) {
  if ($ln -like 'worktree *') {
    if ($cur) { $rows += $cur }
    $cur = [ordered]@{ path = $ln.Substring(9).Trim(); branch = '(detached)'; sha = ''; commitDate = ''; dirty = $false }
  } elseif ($cur -and $ln -like 'HEAD *') {
    $cur.sha = $ln.Substring(5).Trim()
  } elseif ($cur -and $ln -like 'branch *') {
    $cur.branch = ($ln.Substring(7) -replace '^refs/heads/', '')
  }
}
if ($cur) { $rows += $cur }

$batchRows = @()
foreach ($w in $rows) {
  if (((Get-Date) - $started).TotalMinutes -gt 15) {
    Write-Error 'STOP: inventory exceeded 15 minutes at worktree sizing step.'
    exit 4
  }
  $wt = $w.path -replace '/', '\'
  $folder = Split-Path $wt -Leaf
  $w.lastWrite = $null
  if (Test-Path -LiteralPath $wt) { $w.lastWrite = (Get-Item -LiteralPath $wt).LastWriteTime.ToString('s') }
  $w.sizeGb = Get-SizeGB $wt
  $porcelain = & git -C $wt --no-optional-locks status --porcelain 2>$null
  $w.dirty = [bool]$porcelain
  $log1 = & git -C $wt --no-optional-locks log -1 --format=%cI 2>$null
  $w.commitDate = if ($log1) { $log1.Trim() } else { '' }
  if (-not $w.sha) { $w.sha = (& git -C $wt --no-optional-locks rev-parse HEAD 2>$null) }
  $tip = if ($w.sha) { Test-TipPreserved $w.sha } else { $false }
  if ($w.sha -and -not $tip -and -not (Invoke-GitOk @('cat-file', '-e', $w.sha))) { $w.undecided = $true } else { $w.undecided = $false }
  $w.tipPreserved = [bool]$tip
  $w.folder = $folder
  $isPrimary = ($wt -eq $primaryPath) -or ($wt -eq $RepoRoot)
  $w.isPrimary = $isPrimary
  $batchRows += [ordered]@{
    isPrimary    = $isPrimary
    dirty        = [bool]$w.dirty
    tipPreserved = [bool]$tip
    undecided    = [bool]$w.undecided
    branch       = [string]$w.branch
    folder       = [string]$folder
    path         = [string]$wt
  }
}

$batchInput = @{
  boardPath = $BoardPath
  sinceMs   = $sinceMs
  rows      = $batchRows
}
$classResults = Invoke-BatchClassify $batchInput $classifyCli $NodeExe
if (-not $classResults) { $classResults = @() }
if ($classResults.Count -ne $rows.Count) {
  Write-Warning ("Classifier row count mismatch: {0} vs {1}" -f $classResults.Count, $rows.Count)
}
for ($i = 0; $i -lt $rows.Count; $i++) {
  $w = $rows[$i]
  $r = $classResults[$i]
  $w.class = [string]$r.class
  $w.keepReason = if ($r.keepReason) { [string]$r.keepReason } else { $null }
  $w.reviewSub = if ($r.reviewSub) { [string]$r.reviewSub } else { $null }
  $rows[$i] = $w
}

$primaryRow = @($rows | Where-Object { $_.isPrimary } | Select-Object -First 1)
$linkedRows = @($rows | Where-Object { -not $_.isPrimary })
$totals = @{ removable = @{ count = 0; gb = 0.0 }; review = @{ count = 0; gb = 0.0 }; keep = @{ count = 0; gb = 0.0 } }
foreach ($w in $linkedRows) {
  $cls = $w.class
  if ($cls -eq 'primary') { continue }
  if (-not $totals.ContainsKey($cls)) { $cls = 'review'; $w.class = 'review' }
  $totals[$cls].count++
  $totals[$cls].gb += [double]$w.sizeGb
}
foreach ($k in $totals.Keys) { $totals[$k].gb = [math]::Round($totals[$k].gb, 2) }

$primaryGb = 0.0
if ($primaryRow) { $primaryGb = [math]::Round([double]$primaryRow.sizeGb, 2) }

$staleClean = @($linkedRows | Where-Object {
  $_.dirty -eq $false -and $_.lastWrite -and ([datetime]$_.lastWrite -lt $fiveDaysAgo)
})
$staleCleanGb = 0.0
foreach ($w in $staleClean) { $staleCleanGb += [double]$w.sizeGb }
$staleCleanGb = [math]::Round($staleCleanGb, 2)
$staleCleanRemovable = @($staleClean | Where-Object { $_.class -eq 'removable' })

$tmpLarge = @()
$tmpDir = Join-Path $RepoRoot '.tmp'
if (Test-Path -LiteralPath $tmpDir) {
  foreach ($f in Get-ChildItem -LiteralPath $tmpDir -File -Recurse -Force -ErrorAction SilentlyContinue) {
    if ($f.Length -ge 20MB) {
      $tmpLarge += [ordered]@{ path = $f.FullName; sizeMb = [math]::Round($f.Length / 1MB, 1); ageDays = [math]::Round(((Get-Date) - $f.LastWriteTime).TotalDays, 1) }
    }
  }
}

$strayName = '.worktreessonnet-review-B-1-r2node_modules'
$strayPath = Join-Path $RepoRoot $strayName
$stray = $null
if (Test-Path -LiteralPath $strayPath) { $stray = [ordered]@{ path = $strayPath; sizeGb = Get-SizeGB $strayPath } }

$vibesPath = 'D:\project\vibes.app'
$vibes = $null
if (Test-Path -LiteralPath $vibesPath) { $vibes = [ordered]@{ path = $vibesPath; sizeGb = Get-SizeGB $vibesPath } }

$stamp = Get-Date -Format 'yyyyMMdd-HHmm'
$durationSec = [math]::Round(((Get-Date) - $started).TotalSeconds, 1)
$outDir = Join-Path $RepoRoot '.tmp'
New-Item -ItemType Directory -Force -Path $outDir | Out-Null
$jsonPath = Join-Path $outDir "cleanup-inventory-$stamp.json"
$mdPath = Join-Path $outDir "cleanup-inventory-$stamp.md"

$report = [ordered]@{
  at             = (Get-Date).ToString('s')
  durationSec    = $durationSec
  repoRoot       = $RepoRoot
  baseline       = $BaselineBranch
  primary        = if ($primaryRow) { [ordered]@{ path = $primaryRow.path; gb = $primaryGb; branch = $primaryRow.branch } } else { $null }
  linkedCount    = $linkedRows.Count
  totals         = $totals
  staleClean5d   = @{ count = $staleClean.Count; gb = $staleCleanGb; removableCount = $staleCleanRemovable.Count }
  worktrees      = $rows
  tmpLargeFiles  = $tmpLarge
  strayFolder    = $stray
  vibesApp       = $vibes
}
$utf8NoBom = New-Object System.Text.UTF8Encoding $false
[System.IO.File]::WriteAllText($jsonPath, ($report | ConvertTo-Json -Depth 8), $utf8NoBom)

$removableRows = @($linkedRows | Where-Object { $_.class -eq 'removable' } | Sort-Object { [double]$_.sizeGb } -Descending)
$reviewDirty = @($linkedRows | Where-Object { $_.class -eq 'review' -and $_.reviewSub -eq 'dirty' } | Sort-Object { [double]$_.sizeGb } -Descending)
$reviewClean = @($linkedRows | Where-Object { $_.class -eq 'review' -and $_.reviewSub -ne 'dirty' } | Sort-Object { [double]$_.sizeGb } -Descending)
$keepRows = @($linkedRows | Where-Object { $_.class -eq 'keep' } | Sort-Object { [double]$_.sizeGb } -Descending)
$top20 = @($linkedRows | Sort-Object { [double]$_.sizeGb } -Descending | Select-Object -First 20)

function Format-WtLine($w) {
  $gb = [math]::Round([double]$w.sizeGb, 3)
  $d = if ($w.commitDate) { $w.commitDate.Substring(0, 10) } else { '—' }
  return "| ``$($w.folder)`` | $($w.branch) | $gb | $d |"
}

$md = [System.Collections.Generic.List[string]]::new()
[void]$md.Add("# Cleanup inventory $stamp")
[void]$md.Add('')
[void]$md.Add("Read-only scan ($durationSec s). Repository: ``$RepoRoot``")
[void]$md.Add('')
[void]$md.Add('## Class totals (linked worktrees only)')
[void]$md.Add('| Class | Count | GB |')
[void]$md.Add('|---|---:|---:|')
[void]$md.Add("| removable | $($totals.removable.count) | $($totals.removable.gb) |")
[void]$md.Add("| review | $($totals.review.count) | $($totals.review.gb) |")
[void]$md.Add("| keep | $($totals.keep.count) | $($totals.keep.gb) |")
[void]$md.Add('')
if ($primaryRow) {
  [void]$md.Add("**Primary checkout** (not in class totals): ``$($primaryRow.path)`` — $primaryGb GB, branch ``$($primaryRow.branch)``")
  [void]$md.Add('')
}
[void]$md.Add('## Removable')
if ($removableRows.Count -eq 0) {
  [void]$md.Add('- none')
} else {
  [void]$md.Add('| Folder | Branch | GB | Last commit |')
  [void]$md.Add('|---|---|---:|---|')
  foreach ($w in $removableRows) { [void]$md.Add((Format-WtLine $w)) }
}
[void]$md.Add('')
[void]$md.Add('## Review')
$rdGb = 0.0
foreach ($w in $reviewDirty) { $rdGb += [double]$w.sizeGb }
$rdGb = [math]::Round($rdGb, 2)
$rcGb = 0.0
foreach ($w in $reviewClean) { $rcGb += [double]$w.sizeGb }
$rcGb = [math]::Round($rcGb, 2)
[void]$md.Add("### Clean, tip not preserved elsewhere ($($reviewClean.Count) / $rcGb GB)")
if ($reviewClean.Count -eq 0) { [void]$md.Add('- none') }
else {
  [void]$md.Add('| Folder | Branch | GB | Last commit |')
  [void]$md.Add('|---|---|---:|---|')
  foreach ($w in $reviewClean) { [void]$md.Add((Format-WtLine $w)) }
}
[void]$md.Add('')
[void]$md.Add("### Dirty ($($reviewDirty.Count) / $rdGb GB)")
if ($reviewDirty.Count -eq 0) { [void]$md.Add('- none') }
else {
  [void]$md.Add('| Folder | Branch | GB | Last commit |')
  [void]$md.Add('|---|---|---:|---|')
  foreach ($w in $reviewDirty) { [void]$md.Add((Format-WtLine $w)) }
}
[void]$md.Add('')
[void]$md.Add('## Keep')
if ($keepRows.Count -eq 0) {
  [void]$md.Add('- none')
} else {
  [void]$md.Add('| Folder | Branch | GB | Reason |')
  [void]$md.Add('|---|---|---:|---|')
  foreach ($w in $keepRows) {
    $gb = [math]::Round([double]$w.sizeGb, 3)
    $reason = if ($w.keepReason) { $w.keepReason } else { 'keep' }
    [void]$md.Add("| ``$($w.folder)`` | $($w.branch) | $gb | $reason |")
  }
}
[void]$md.Add('')
[void]$md.Add('## Twenty largest linked worktrees')
[void]$md.Add('| Folder | Branch | Class | GB |')
[void]$md.Add('|---|---|---|---:|')
foreach ($w in $top20) {
  $gb = [math]::Round([double]$w.sizeGb, 3)
  [void]$md.Add("| ``$($w.folder)`` | $($w.branch) | $($w.class) | $gb |")
}
[void]$md.Add('')
[void]$md.Add("## Stale clean worktrees (>= 5 days since folder write, all clean linked worktrees)")
[void]$md.Add("- **$($staleClean.Count)** worktrees, **$staleCleanGb** GB ($($staleCleanRemovable.Count) already removable)")
[void]$md.Add('')
[void]$md.Add('## Stray folder (O-08)')
if ($stray) { [void]$md.Add("- ``$strayName`` size $($stray.sizeGb) GB") }
else { [void]$md.Add("- ``$strayName`` not present") }
[void]$md.Add('')
[void]$md.Add('## Deprecated path (report only)')
if ($vibes) { [void]$md.Add("- ``D:\project\vibes.app`` size $($vibes.sizeGb) GB") }
else { [void]$md.Add('- `D:\project\vibes.app` missing') }
[void]$md.Add('')
[void]$md.Add('## .tmp files >= 20 MB')
if ($tmpLarge.Count -eq 0) { [void]$md.Add('- none') }
else { foreach ($t in $tmpLarge) { [void]$md.Add("- $($t.path) ($($t.sizeMb) MB, age $($t.ageDays) d)") } }
[void]$md.Add('')
[void]$md.Add('## Owner notes')
[void]$md.Add('- ``git worktree remove`` deletes only the worktree folder; the branch and its commits remain in the repository.')
[void]$md.Add('- ``tools\disk-cleanup.ps1`` operates on three repositories and also cleans caches and ``%TEMP%`` (dry run by default; ``-Apply`` after review).')
[void]$md.Add('- Dry run: ``powershell -NoProfile -ExecutionPolicy Bypass -File D:\project\vabes.app\tools\disk-cleanup.ps1``')
[void]$md.Add('- Apply after review: ``powershell -NoProfile -ExecutionPolicy Bypass -File D:\project\vabes.app\tools\disk-cleanup.ps1 -Apply``')
[void]$md.Add('')
[void]$md.Add("JSON: ``$jsonPath``")

[System.IO.File]::WriteAllText($mdPath, ($md -join "`n"), $utf8NoBom)

Write-Host "Wrote $mdPath"
Write-Host "Wrote $jsonPath"
Write-Host ("Duration: {0}s" -f $durationSec)
Write-Host ("Linked worktrees: {0}" -f $linkedRows.Count)
Write-Host ("Primary GB (excluded from totals): {0}" -f $primaryGb)
Write-Host ("Totals GB — removable: {0} ({1}), review: {2} ({3}), keep: {4} ({5})" -f `
  $totals.removable.gb, $totals.removable.count, $totals.review.gb, $totals.review.count, $totals.keep.gb, $totals.keep.count)