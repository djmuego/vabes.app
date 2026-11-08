# Disk report for the owner (read-only, deletes nothing). Chief architect, 2026-11-05.
# Shows what takes space in D:\project and in agent worktrees. Uses robocopy /L (lists only) and skips junctions.
$ErrorActionPreference = 'SilentlyContinue'
$null_dir = Join-Path $env:TEMP 'disk-report-null'
function Get-SizeGB([string]$p) {
  $out = & robocopy $p $null_dir /L /S /XJ /NFL /NDL /NJH /BYTES /R:0 /W:0 2>$null
  # Summary rows: Dirs, Files, Bytes (any language). Take the 3rd numeric row = bytes.
  $nums = @($out | Where-Object { $_ -match '^\s*\S+\s*:\s*(\d+)\s+(\d+)' } | ForEach-Object { [double]([regex]::Match($_, ':\s*(\d+)').Groups[1].Value) })
  if ($nums.Count -ge 3) { return [math]::Round($nums[2] / 1GB, 1) }
  return $null
}
$drv = Get-PSDrive -Name ((Get-Item 'D:\project').PSDrive.Name)
Write-Host ("Диск {0}: свободно {1} ГБ из {2} ГБ" -f $drv.Name, [math]::Round($drv.Free/1GB,1), [math]::Round(($drv.Used+$drv.Free)/1GB,1)) -ForegroundColor Cyan
Write-Host "Считаю папки D:\project (1–5 минут)..." -ForegroundColor Yellow
$rows = foreach ($d in Get-ChildItem 'D:\project' -Directory -Force) { [pscustomobject]@{ GB = Get-SizeGB $d.FullName; Folder = $d.FullName } }
$rows | Sort-Object GB -Descending | Format-Table -AutoSize | Out-String -Width 200 | Write-Host
$suspects = @(
  'D:\project\Red-Hub-Pro\redhub-worktrees',
  'D:\project\vabes.app\.worktrees',
  'D:\project\webmoon\.worktrees',
  'D:\project\AI-Assistant-Luna\worktrees',
  'D:\project\AI-Assistant-Luna\.pnpm-store',
  'D:\project\AI-Assistant-Luna\_to_delete',
  'D:\project\webmoon\_to_delete',
  'D:\project\Red-Hub-Pro\_to_delete',
  'D:\project\AI-Assistant-Luna\_archive',
  'D:\project\AI-Assistant-Luna\_corpus-archive'
)
Write-Host "Рабочие копии агентов и мусор:" -ForegroundColor Yellow
$s = foreach ($p in $suspects) { if (Test-Path $p) { [pscustomobject]@{ GB = Get-SizeGB $p; Count = @(Get-ChildItem $p -Directory -Force).Count; Folder = $p } } }
$s | Sort-Object GB -Descending | Format-Table -AutoSize | Out-String -Width 200 | Write-Host
Write-Host "Готово. Ничего не удалено. Пришли этот вывод архитектору." -ForegroundColor Green
