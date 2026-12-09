# Night conveyor watch (architect Vabes, 06.12): one screen with every night lane - run it in a Herdr pane.
$lanes = [ordered]@{
  'Планировщик 1014'    = 'D:\project\vabes.app\tools\night-planner'
  'Vabes Claude 1012'   = 'D:\project\vabes.app\tools\night\claude'
  'Vabes Codex 1013'    = 'D:\project\vabes.app\tools\night\codex'
  'Katusha Claude 1011' = 'D:\project\katusha.halp\tools\claude-loop-9a'
  'Katusha Codex 1015'  = 'D:\project\katusha.halp\tools\night\codex'
  'WebMoon Claude 1016' = 'D:\project\webmoon\tools\night\claude'
  'WebMoon Codex 1017'  = 'D:\project\webmoon\tools\night\codex'
  'Red Hub Claude 1018' = 'D:\project\Red-Hub-Pro\tools\night\claude'
  'Red Hub Codex 1019'  = 'D:\project\Red-Hub-Pro\tools\night\codex'
  'MC Claude 1009'      = 'D:\project\akvigor.com\tools\claude-loop'
  'MC Codex 1010'       = 'D:\project\akvigor.com\tools\codex-loop'
}
while ($true) {
  Clear-Host
  Write-Host ('Ночной конвейер Vabes  ' + (Get-Date -Format 'dd.MM HH:mm:ss') + '   (Ctrl+C - выход)') -ForegroundColor Cyan
  Write-Host ''
  foreach ($k in $lanes.Keys) {
    $d = $lanes[$k]
    $st = 'stop'; $color = 'DarkGray'
    if (Test-Path (Join-Path $d 'STOP')) { $st = 'HOLD'; $color = 'Yellow' }
    elseif (Test-Path (Join-Path $d 'loop.pid')) { $st = 'RUN '; $color = 'Green' }
    $last = ''; $lg = Join-Path $d 'logs\loop.log'
    if (Test-Path $lg) { $last = [string](Get-Content $lg -Tail 1 -ErrorAction SilentlyContinue) }
    $last = $last -replace '^\d{4}-\d\d-\d\dT', ''
    if ($last.Length -gt 120) { $last = $last.Substring(0, 120) }
    Write-Host ('{0,-20} {1}  {2}' -f $k, $st, $last) -ForegroundColor $color
  }
  Start-Sleep -Seconds 20
}
