# Disk cleanup for the owner. Chief architect, 2026-11-05.
# Default = DRY RUN: only shows what would be removed. Add -Apply to remove.
# Removes only reproducible things:
#   - npm cache, pnpm store garbage, %TEMP% files older than 2 days;
#   - CLEAN agent worktrees not used for 24 h+ (git worktree remove, never --force).
#     The branch and its commits stay; only the folder (with node_modules/vendor) goes.
# Never touches: primary checkouts, Red Hub (owner works there), worktrees used in the last 24 h,
#   worktrees with uncommitted or untracked files, locked worktrees, the keep-list.
param([switch]$Apply)
$ErrorActionPreference = 'SilentlyContinue'
function FreeGB([string]$d) { [math]::Round((Get-PSDrive $d).Free/1GB,1) }
$mode = if ($Apply) { 'УДАЛЯЮ' } else { 'ПРОБНЫЙ ПРОГОН — ничего не удаляю' }
Write-Host "Уборка диска: $mode" -ForegroundColor Cyan
$beforeD = FreeGB 'D'; $beforeC = FreeGB 'C'
Write-Host "Свободно сейчас: D: $beforeD ГБ, C: $beforeC ГБ"

$loops = @(Get-CimInstance Win32_Process -Filter "Name='powershell.exe'" | Where-Object { $_.CommandLine -like '*cursor-loop.ps1*' })
if ($loops.Count -gt 0) { Write-Host ("Внимание: работают циклы ({0} шт.). Их свежие рабочие копии не трогаю; pnpm-склад не чищу." -f $loops.Count) -ForegroundColor Yellow }

# 1) Caches
Write-Host "`n1) Кэши" -ForegroundColor Yellow
if ($Apply) {
  if (Get-Command npm -ErrorAction SilentlyContinue) { npm cache clean --force *> $null; Write-Host "  npm: кэш очищен" }
  if ($loops.Count -eq 0 -and (Get-Command pnpm -ErrorAction SilentlyContinue)) {
    Push-Location 'D:\project\AI-Assistant-Luna'; pnpm store prune *> $null; Pop-Location; Write-Host "  pnpm: неиспользуемые пакеты убраны"
  }
  Get-ChildItem -LiteralPath $env:TEMP -Force | Where-Object { $_.LastWriteTime -lt (Get-Date).AddDays(-2) } | Remove-Item -Recurse -Force -ErrorAction SilentlyContinue
  Write-Host "  TEMP: файлы старше 2 дней удалены (занятые пропущены)"
} else { Write-Host "  будет: npm cache clean, pnpm store prune (только при остановленных циклах), TEMP старше 2 дней" }

# 2) Agent worktrees
Write-Host "`n2) Старые рабочие копии агентов (ветки и коммиты остаются)" -ForegroundColor Yellow
$repos = @('D:\project\vabes.app', 'D:\project\webmoon', 'D:\project\AI-Assistant-Luna\luna')
$keep  = @('root-integ', 'loops-main', 'base', 'cursora-release', 'seo', 'stand-main', 'main-window-0411', 'galaxy-rf')
$cutoff = (Get-Date).AddHours(-24)
function LastUsed([string]$wt) {
  $t = (Get-Item -LiteralPath $wt).LastWriteTime
  $gd = git -C $wt rev-parse --absolute-git-dir 2>$null
  if ($gd) {
    foreach ($f in @('index', 'HEAD', 'logs\HEAD', 'FETCH_HEAD', 'ORIG_HEAD')) {
      $p = Join-Path $gd $f
      if (Test-Path -LiteralPath $p) { $m = (Get-Item -LiteralPath $p).LastWriteTime; if ($m -gt $t) { $t = $m } }
    }
  }
  return $t
}
$cand = 0; $removed = 0; $failed = 0; $recent = 0; $dirty = 0; $kept = 0
foreach ($repo in $repos) {
  if (-not (Test-Path -LiteralPath (Join-Path $repo '.git'))) { continue }
  $list = @(); $cur = $null
  foreach ($ln in (git -C $repo worktree list --porcelain 2>$null)) {
    if ($ln -like 'worktree *') { if ($cur) { $list += $cur }; $cur = [ordered]@{ path = $ln.Substring(9); branch = '(без ветки)'; locked = $false } }
    elseif ($cur -and $ln -like 'branch *') { $cur.branch = $ln.Substring(7) -replace '^refs/heads/', '' }
    elseif ($cur -and $ln -like 'locked*') { $cur.locked = $true }
  }
  if ($cur) { $list += $cur }
  $list = @($list | Select-Object -Skip 1)   # first entry = primary checkout, never touched
  Write-Host ("  {0}: рабочих копий {1}" -f $repo, $list.Count)
  foreach ($w in $list) {
    $wt = $w.path -replace '/', '\'
    $name = Split-Path $wt -Leaf
    if (-not (Test-Path -LiteralPath $wt)) { continue }
    if ($w.locked -or ($keep -contains $name)) { $kept++; continue }
    $last = LastUsed $wt
    if ($last -gt $cutoff) { $recent++; continue }
    if (git -C $wt --no-optional-locks status --porcelain 2>$null) { $dirty++; continue }
    $cand++
    if ($Apply) {
      git -C $repo worktree remove $wt 2>$null
      if ($LASTEXITCODE -eq 0) { $removed++ } else { $failed++; Write-Host "    не удалось: $wt" -ForegroundColor DarkYellow }
    } else {
      Write-Host ("    - {0}  [{1}]  последний раз {2:dd.MM HH:mm}" -f $name, $w.branch, $last)
    }
  }
  if ($Apply) { git -C $repo worktree prune 2>$null }
}
Write-Host ("  итог: к удалению {0}; удалено {1}; не удалось {2}; оставлены: свежие {3}, с изменениями {4}, закреплённые {5}" -f $cand, $removed, $failed, $recent, $dirty, $kept)

if ($Apply) {
  $afterD = FreeGB 'D'; $afterC = FreeGB 'C'
  Write-Host ("`nБыло D: {0} ГБ, C: {1} ГБ  ->  стало D: {2} ГБ, C: {3} ГБ" -f $beforeD, $beforeC, $afterD, $afterC) -ForegroundColor Green
} else {
  Write-Host "`nПробный прогон окончен. Если список устраивает, запусти ту же команду с -Apply" -ForegroundColor Green
}
