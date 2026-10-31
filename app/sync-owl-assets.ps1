$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
$htmlPath = Join-Path $PSScriptRoot 'index.html'
$audioMap = @{}
foreach ($name in @('event','attention','alert')) {
    $bytes = [IO.File]::ReadAllBytes((Join-Path $projectRoot "widget\sounds\$name.wav"))
    $audioMap[$name] = 'data:audio/wav;base64,' + [Convert]::ToBase64String($bytes)
}
$parts = @('widget\owl-art.js','widget\vabes-owl.js','widget\owl-sounds.js','app\owl-dashboard.js')
$scripts = @('globalThis.VabesOwlAudioAssets = ' + ($audioMap | ConvertTo-Json -Compress) + ';')
foreach ($part in $parts) { $scripts += [IO.File]::ReadAllText((Join-Path $projectRoot $part)) }
$content = "<!-- VABES_OWL_ASSETS_START -->`n<script>`n" + ($scripts -join "`n") + "`n</script>`n<!-- VABES_OWL_ASSETS_END -->"
$html = [IO.File]::ReadAllText($htmlPath)
$pattern = '(?s)<!-- VABES_OWL_ASSETS_START -->.*?<!-- VABES_OWL_ASSETS_END -->'
if ($html -match $pattern) { $html = [regex]::Replace($html,$pattern,[Text.RegularExpressions.MatchEvaluator]{ param($match) $content }) }
else { $position = $html.IndexOf('<script>'); if ($position -lt 0) { throw 'Dashboard script marker missing.' }; $html = $html.Insert($position,$content+"`n") }
[IO.File]::WriteAllText($htmlPath,$html,[Text.UTF8Encoding]::new($false))
Write-Output 'Embedded the current Vabes vector, audio, and dashboard bridge assets.'
