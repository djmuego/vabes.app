# Applies HERDR-CHAT-1 (Agents tab) diff onto the primary Vabes tree. Backs up touched files; supports dry-run and rollback.
param(
  [switch]$DryRun,
  [switch]$Rollback,
  [switch]$StrictHeadCheck,
  [string]$PrimaryTree = 'D:\project\vabes.app',
  [string]$RepoRoot = '',
  [string]$DiffBase = '069d3428',
  [string]$DiffHead = '67cec5f2'
)
$ErrorActionPreference = 'Stop'

$CanonicalPrimary = 'D:\project\vabes.app'
$BackupRootRel = 'logs\_herdr\apply-backup'
$DiffRange = "${DiffBase}..${DiffHead}"
# Only runtime + herdr tools; never BOARD, Obsidian, dispatch, logs via this script.
$GitDiffPathSpec = @('app', 'tools/herdr')

function Test-AllowedApplyPath {
  param([string]$Rel)
  $r = ($Rel -replace '\\', '/').Trim()
  if (-not $r) { return $false }
  if ($r -eq 'BOARD.md') { return $false }
  if ($r -like 'Obsidian/*' -or $r -like 'Obsidian') { return $false }
  if ($r -like '.dispatch/*' -or $r -like '.dispatch') { return $false }
  if ($r -like 'logs/*' -or $r -like 'logs') { return $false }
  if ($r -like 'app' -or $r -like 'app/*') { return $true }
  if ($r -like 'tools/herdr' -or $r -like 'tools/herdr/*') { return $true }
  return $false
}

function Resolve-RepoRoot {
  param([string]$Tree, [string]$Override)
  if ($Override) { return (Resolve-Path -LiteralPath $Override).Path }
  $top = (& git -C $Tree rev-parse --show-toplevel 2>$null)
  if (-not $top) { throw 'git rev-parse failed' }
  return $top.Trim()
}

function Get-DiffPatch {
  param([string]$Root, [string]$Range, [string]$Dest)
  $dir = Split-Path -Parent $Dest
  if (-not (Test-Path $dir)) { New-Item -ItemType Directory -Force -Path $dir | Out-Null }
  $pathArg = ($GitDiffPathSpec -join ' ')
  $psi = New-Object System.Diagnostics.ProcessStartInfo
  $psi.FileName = 'git'
  $psi.Arguments = "-C `"$Root`" diff $Range -- $pathArg"
  $psi.RedirectStandardOutput = $true
  $psi.UseShellExecute = $false
  $psi.CreateNoWindow = $true
  $proc = [Diagnostics.Process]::Start($psi)
  $text = $proc.StandardOutput.ReadToEnd()
  $proc.WaitForExit()
  if ($proc.ExitCode -ne 0) {
    Write-Host 'Не удалось получить patch (git diff).' -ForegroundColor Red
    exit 1
  }
  [IO.File]::WriteAllText($Dest, $text, (New-Object Text.UTF8Encoding $false))
  if (-not (Test-Path $Dest) -or (Get-Item $Dest).Length -lt 8) {
    Write-Host 'Не удалось получить patch (пустой diff).' -ForegroundColor Red
    exit 1
  }
}

function Get-AllDiffPaths {
  param([string]$Root, [string]$Range)
  $lines = & git -C $Root diff --name-only $Range
  if (-not $lines) { return @() }
  return @($lines | ForEach-Object { $_.Trim() } | Where-Object { $_ })
}

function Get-PatchPaths {
  param([string]$Root, [string]$Range)
  $pathArg = $GitDiffPathSpec
  $lines = & git -C $Root diff --name-only $Range -- @pathArg
  if (-not $lines) { return @() }
  $paths = @($lines | ForEach-Object { $_.Trim() } | Where-Object { $_ })
  return @($paths | Where-Object { Test-AllowedApplyPath $_ })
}

function Get-ExcludedDiffPaths {
  param([string]$Root, [string]$Range)
  $all = Get-AllDiffPaths -Root $Root -Range $Range
  $allowed = @(Get-PatchPaths -Root $Root -Range $Range)
  $set = @{}
  foreach ($a in $allowed) { $set[$a] = $true }
  return @($all | Where-Object { -not $set[$_] })
}

function Get-FileSha256 {
  param([string]$Path)
  if (-not (Test-Path -LiteralPath $Path)) { return $null }
  return (Get-FileHash -LiteralPath $Path -Algorithm SHA256).Hash.ToLowerInvariant()
}

function Get-BackupRoot {
  param([string]$Tree)
  return (Join-Path $Tree $BackupRootRel)
}

function Get-NewestBackupDir {
  param([string]$Tree)
  $root = Get-BackupRoot $Tree
  if (-not (Test-Path $root)) { return $null }
  $dirs = @(Get-ChildItem -LiteralPath $root -Directory | Sort-Object Name -Descending)
  if (-not $dirs.Count) { return $null }
  return $dirs[0].FullName
}

function Out-GitLines {
  process {
    if ($_ -is [System.Management.Automation.ErrorRecord]) { $_.ToString() }
    else { $_ }
  }
}

function Write-ApplyManifest {
  param([string]$Dir, [hashtable]$Manifest)
  $manifestPath = Join-Path $Dir 'manifest.json'
  ($Manifest | ConvertTo-Json -Depth 6) | Out-File -FilePath $manifestPath -Encoding UTF8
}

function Read-Manifest {
  param([string]$Dir)
  $path = Join-Path $Dir 'manifest.json'
  if (-not (Test-Path $path)) {
    Write-Host 'В резервной копии нет manifest.json.' -ForegroundColor Red
    exit 1
  }
  return (Get-Content $path -Raw -Encoding UTF8 | ConvertFrom-Json)
}

function Restore-FilesFromBackup {
  param([string]$Tree, [string]$BackupDir, $ManifestFiles)
  foreach ($p in $ManifestFiles.PSObject.Properties) {
    $rel = $p.Name
    $live = Join-Path $Tree ($rel -replace '/', '\')
    $src = Join-Path $BackupDir ($rel -replace '/', '\')
    if (Test-Path -LiteralPath $src) {
      $parent = Split-Path -Parent $live
      if (-not (Test-Path $parent)) { New-Item -ItemType Directory -Force -Path $parent | Out-Null }
      Copy-Item -LiteralPath $src -Destination $live -Force
    } elseif ($p.Value.wasNew -eq $true -and (Test-Path -LiteralPath $live)) {
      Remove-Item -LiteralPath $live -Force
    }
  }
}

function Test-GitApplyCheck {
  param([string]$Tree, [string]$Patch)
  Push-Location $Tree
  try {
    $prevDir = $env:GIT_DIR
    $prevWork = $env:GIT_WORK_TREE
    $env:GIT_DIR = ''
    $env:GIT_WORK_TREE = ''
    try {
      $oldEap = $ErrorActionPreference
      $ErrorActionPreference = 'Continue'
      try {
        $out = @( & git apply --check --whitespace=nowarn $Patch 2>&1 | Out-GitLines )
        $code = $LASTEXITCODE
        return @{ Ok = ($code -eq 0); Output = ($out -join [Environment]::NewLine).Trim() }
      } finally {
        $ErrorActionPreference = $oldEap
      }
    } finally {
      if ($null -ne $prevDir) { $env:GIT_DIR = $prevDir } else { Remove-Item Env:GIT_DIR -ErrorAction SilentlyContinue }
      if ($null -ne $prevWork) { $env:GIT_WORK_TREE = $prevWork } else { Remove-Item Env:GIT_WORK_TREE -ErrorAction SilentlyContinue }
    }
  } finally {
    Pop-Location
  }
}

function Invoke-GitApply {
  param([string]$Tree, [string]$Patch)
  Push-Location $Tree
  try {
    $prevDir = $env:GIT_DIR
    $prevWork = $env:GIT_WORK_TREE
    $env:GIT_DIR = ''
    $env:GIT_WORK_TREE = ''
    try {
      $oldEap = $ErrorActionPreference
      $ErrorActionPreference = 'Continue'
      try {
        $out = ( @(& git apply --whitespace=nowarn $Patch 2>&1 | Out-GitLines) -join [Environment]::NewLine ).Trim()
        if ($LASTEXITCODE -ne 0) { throw "git apply exit $LASTEXITCODE`n$out" }
        if ($out -match 'Skipped patch') { throw "git apply не применил patch (пропуски):`n$out" }
        return $out
      } finally {
        $ErrorActionPreference = $oldEap
      }
    } finally {
      if ($null -ne $prevDir) { $env:GIT_DIR = $prevDir } else { Remove-Item Env:GIT_DIR -ErrorAction SilentlyContinue }
      if ($null -ne $prevWork) { $env:GIT_WORK_TREE = $prevWork } else { Remove-Item Env:GIT_WORK_TREE -ErrorAction SilentlyContinue }
    }
  } finally {
    Pop-Location
  }
}

function Assert-TreeMatchesHead {
  param([string]$Tree, [string]$Root, [string]$Head, [string[]]$Paths)
  $bad = @()
  foreach ($rel in $Paths) {
    $live = Join-Path $Tree ($rel -replace '/', '\')
    if (-not (Test-Path -LiteralPath $live)) { $bad += "$rel (нет файла)"; continue }
    $want = (& git -C $Root rev-parse "${Head}:${rel}" 2>$null).Trim()
    $have = (& git -C $Tree hash-object $live 2>$null).Trim()
    if (-not $want -or $have -ne $want) { $bad += $rel }
  }
  if ($bad.Count) {
    throw "Содержимое не совпадает с ${Head}: $($bad -join ', ')"
  }
}

if (-not $DryRun -and -not $Rollback -and -not $RepoRoot) {
  try {
    $normPrimary = (Resolve-Path -LiteralPath $PrimaryTree).Path
    $normCanon = (Resolve-Path -LiteralPath $CanonicalPrimary).Path
    if ($normPrimary -ne $normCanon) {
      Write-Host "Отказ: путь основного дерева должен быть $CanonicalPrimary" -ForegroundColor Red
      exit 1
    }
  } catch {
    Write-Host "Отказ: путь основного дерева должен быть $CanonicalPrimary" -ForegroundColor Red
    exit 1
  }
}

$repo = Resolve-RepoRoot -Tree $PrimaryTree -Override $RepoRoot
$patchFile = Join-Path $env:TEMP ("herdr-chat-apply-{0}.patch" -f ([guid]::NewGuid().ToString('N')))
try {
  Get-DiffPatch -Root $repo -Range $DiffRange -Dest $patchFile
  $paths = Get-PatchPaths -Root $repo -Range $DiffRange
  $excluded = Get-ExcludedDiffPaths -Root $repo -Range $DiffRange

  if ($Rollback) {
    $backupDir = Get-NewestBackupDir $PrimaryTree
    if (-not $backupDir) {
      Write-Host 'Нет резервных копий для отмены.' -ForegroundColor Red
      exit 1
    }
    $manifest = Read-Manifest $backupDir
    if ($manifest.applyComplete -eq $true) {
      $drift = @()
      foreach ($p in $manifest.files.PSObject.Properties) {
        $rel = $p.Name
        $live = Join-Path $PrimaryTree ($rel -replace '/', '\')
        $expect = [string]$p.Value.postApplySha256
        $actual = Get-FileSha256 $live
        if ($expect -and $actual -ne $expect) { $drift += $rel }
      }
      if ($drift.Count) {
        Write-Host 'Отказ: после применения файлы изменились (откат небезопасен):' -ForegroundColor Red
        $drift | ForEach-Object { Write-Host "  $_" }
        exit 1
      }
    }
    Restore-FilesFromBackup -Tree $PrimaryTree -BackupDir $backupDir -ManifestFiles $manifest.files
    Write-Host "Откат выполнен из: $backupDir" -ForegroundColor Green
    Write-Host 'Apply done. Restart the board separately: launch\restart-server.ps1'
    exit 0
  }

  $check = Test-GitApplyCheck -Tree $PrimaryTree -Patch $patchFile
  if ($DryRun) {
    Write-Host "Проверка наложения diff $DiffRange (allow-list: app/, tools/herdr/) : $(if ($check.Ok) { 'успех' } else { 'конфликт' })"
    if (-not $check.Ok -and $check.Output) { Write-Host $check.Output }
    if ($excluded.Count) {
      Write-Host 'Исключены из patch (вне allow-list):'
      $excluded | ForEach-Object { Write-Host "  $_" }
    }
    Write-Host 'Файлы в patch:'
    $paths | ForEach-Object { Write-Host "  $_" }
    exit $(if ($check.Ok) { 0 } else { 1 })
  }

  if (-not $check.Ok) {
    Write-Host 'Отказ: patch не накладывается на дерево из-за несохранённых локальных изменений или расхождения с базой.' -ForegroundColor Red
    if ($check.Output) { Write-Host $check.Output }
    Write-Host 'Сохрани или отмени свои правки в указанных файлах и повтори, либо работай в отдельном worktree.' -ForegroundColor Yellow
    exit 1
  }

  $stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
  $backupDir = Join-Path (Get-BackupRoot $PrimaryTree) $stamp
  New-Item -ItemType Directory -Force -Path $backupDir | Out-Null

  $manifestFiles = [ordered]@{}
  foreach ($rel in $paths) {
    $live = Join-Path $PrimaryTree ($rel -replace '/', '\')
    $dest = Join-Path $backupDir ($rel -replace '/', '\')
    $wasNew = -not (Test-Path -LiteralPath $live)
    if (-not $wasNew) {
      $parent = Split-Path -Parent $dest
      if (-not (Test-Path $parent)) { New-Item -ItemType Directory -Force -Path $parent | Out-Null }
      Copy-Item -LiteralPath $live -Destination $dest -Force
    }
    $manifestFiles[$rel] = @{
      wasNew = $wasNew
      preApplySha256 = $(if ($wasNew) { $null } else { Get-FileSha256 $live })
    }
  }

  $manifest = [ordered]@{
    diffBase = $DiffBase
    diffHead = $DiffHead
    startedAt = (Get-Date).ToString('o')
    backupDir = $backupDir
    applyComplete = $false
    applyFailed = $false
    files = $manifestFiles
  }
  Write-ApplyManifest -Dir $backupDir -Manifest $manifest

  try {
    Invoke-GitApply -Tree $PrimaryTree -Patch $patchFile | Out-Null
    if ($StrictHeadCheck) {
      Assert-TreeMatchesHead -Tree $PrimaryTree -Root $repo -Head $DiffHead -Paths $paths
    }
    foreach ($rel in $paths) {
      $live = Join-Path $PrimaryTree ($rel -replace '/', '\')
      $manifestFiles[$rel]['postApplySha256'] = Get-FileSha256 $live
    }
    $manifest.applyComplete = $true
    $manifest.completedAt = (Get-Date).ToString('o')
    $manifest.files = $manifestFiles
    Write-ApplyManifest -Dir $backupDir -Manifest $manifest
  } catch {
    Write-Host 'Ошибка после git apply; откатываю файлы из резервной копии…' -ForegroundColor Yellow
    Restore-FilesFromBackup -Tree $PrimaryTree -BackupDir $backupDir -ManifestFiles $manifest.files
    $manifest.applyComplete = $false
    $manifest.applyFailed = $true
    $manifest.failedAt = (Get-Date).ToString('o')
    $manifest.failure = $_.Exception.Message
    Write-ApplyManifest -Dir $backupDir -Manifest $manifest
    Write-Host $_.Exception.Message -ForegroundColor Red
    exit 1
  }

  Write-Host "Резервная копия: $backupDir" -ForegroundColor Green
  Write-Host 'Apply done. Restart the board separately: launch\restart-server.ps1'
}
finally {
  if (Test-Path -LiteralPath $patchFile) { Remove-Item -LiteralPath $patchFile -Force -ErrorAction SilentlyContinue }
}