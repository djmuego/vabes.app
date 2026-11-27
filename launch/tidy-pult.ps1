# Порядок в _ПУЛЬТ (архитектор 31.10). Раскладывает кнопки по папкам. Ничего не удаляет: замещённые старые версии — в _ПУЛЬТ\_старое.
# Запускается один раз из start-monitor.ps1. Повторный запуск безопасен. Пропускается, если пульт не настроен.
$repoRoot = Split-Path -Parent $PSScriptRoot
$P = if ($env:VABES_PULT) { $env:VABES_PULT } else { Join-Path (Split-Path -Parent $repoRoot) '_ПУЛЬТ' }
if (-not (Test-Path -LiteralPath $P)) { return }
$marker = Join-Path $repoRoot '.tmp\pult-tidy-31-10.done'
if (Test-Path -LiteralPath $marker) { return }
$map = [ordered]@{
  'Циклы'      = @('Цикл — Cursor.cmd','Цикл — Codex.cmd','Цикл — Claude Sonnet.cmd','Цикл — Claude Opus.cmd','Луна — Цикл Cursor B.cmd','WebMoon — Цикл Cursor.cmd','WebMoon — Цикл Cursor B.cmd','WebMoon — Цикл Codex.cmd','WebMoon — Цикл Sonnet.cmd','WebMoon — Цикл SEO.cmd','WebMoon — Цикл SEO (стоп).cmd','Red-Hub — Цикл Cursor.cmd','Red-Hub — Цикл Codex.cmd','Red-Hub — Цикл Sonnet.cmd','Циклы — запустить все.cmd','Циклы — остановить все.cmd')
  'Приложения' = @('Луна — запуск.cmd','Red-Hub — Рабочая.cmd','Red-Hub — Разработка.cmd','Red-Hub — Тест владельца.cmd')
  'Сервис'     = @('Заморозка перед показом.cmd','Зависимости (докачать пакеты).cmd','НАСТРОИТЬ циклы для всех проектов.cmd','Логи — собрать.cmd','Ярлыки на рабочий стол.cmd','make-shortcuts.ps1','pult.ps1')
  '_старое'    = @('Циклы — ПУЛЬТ (статус, старт, стоп).cmd','Циклы — МОНИТОР.cmd')
}
$old = Join-Path $P '_старое'
foreach ($dir in $map.Keys) {
  $d = Join-Path $P $dir; New-Item -ItemType Directory -Force -Path $d | Out-Null
  foreach ($f in $map[$dir]) {
    $src = Join-Path $P $f; if (-not (Test-Path -LiteralPath $src)) { continue }
    $dst = Join-Path $d $f
    if (Test-Path -LiteralPath $dst) { New-Item -ItemType Directory -Force -Path $old | Out-Null; $dst = Join-Path $old $f; if (Test-Path -LiteralPath $dst) { $dst = Join-Path $old ((Get-Date -Format 'HHmmss') + ' ' + $f) } }
    try { Move-Item -LiteralPath $src -Destination $dst -ErrorAction Stop; Write-Host "  $f → $dir" } catch { Write-Host "  не перенесён (занят?): $f" -ForegroundColor Yellow }
  }
}
try { $ms = Join-Path $P 'Сервис\make-shortcuts.ps1'; if (Test-Path -LiteralPath $ms) { & $ms } } catch { Write-Host "Ярлыки: $_" -ForegroundColor Yellow }
Set-Content -LiteralPath $marker (Get-Date -Format s)
Write-Host 'Пульт разложен по папкам: Циклы, Приложения, Сервис (старое — в _старое).' -ForegroundColor Green
