[CmdletBinding()]
param([switch]$ValidateOnly)
$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
$htmlPath = Join-Path $PSScriptRoot 'index.html'
$roles = @('event','attention','alert','success','flight')
$catalogPath = Join-Path $projectRoot 'widget\sounds\bank-catalog.json'
$catalog = [IO.File]::ReadAllText($catalogPath) | ConvertFrom-Json
if ((@($catalog.roles) -join ',') -ne ($roles -join ',')) { throw 'Sound bank roles do not match the supported contract.' }
$expectedIds = @(); foreach ($family in @('owl','system')) { foreach ($role in $roles) { $expectedIds += "$family-$role" } }
$audioMap = @{}; $safeEntries = @()
foreach ($entry in @($catalog.entries)) {
    $bankId = [string]$entry.id
    if ($bankId -notin $expectedIds -or $audioMap.ContainsKey($bankId)) { throw 'Sound bank contains an unsupported or duplicate ID.' }
    $bytes = [IO.File]::ReadAllBytes((Join-Path $projectRoot "widget\sounds\library\$bankId.wav"))
    if ($bytes.Length -lt 44 -or [Text.Encoding]::ASCII.GetString($bytes,0,4) -ne 'RIFF') { throw "Invalid sound bank WAV: $bankId" }
    $audioMap[$bankId] = 'data:audio/wav;base64,' + [Convert]::ToBase64String($bytes)
    $safeEntries += [ordered]@{ id=$bankId; family=[string]$entry.family; role=[string]$entry.role; name=[ordered]@{ru=[string]$entry.name.ru;en=[string]$entry.name.en}; file="library/$bankId.wav"; loop=[bool]$entry.loop; durationSeconds=[double]$entry.durationSeconds; peak=[double]$entry.peak; rms=[double]$entry.rms }
}
if ($audioMap.Count -ne 10) { throw 'The sound bank must contain exactly ten WAV files.' }
$defaultMap = [ordered]@{}; foreach ($role in $roles) { $bankId=[string]$catalog.defaultByRole.$role; if ($bankId -notin $expectedIds) { throw 'Invalid default sound assignment.' }; $defaultMap[$role]=$bankId }
$safeCatalog = [ordered]@{version=[int]$catalog.version;roles=$roles;defaultByRole=$defaultMap;entries=$safeEntries}
$parts = @('widget\owl-art.js','widget\vabes-owl.js','widget\owl-sounds.js','app\cyber-status-feed-runtime.js','app\owl-dashboard.js','app\assets\home-console-art.js','app\project-icons.js','app\provider-logos.js','app\home-console.js','app\home-assistants.js','app\flow-home.js','app\overview-collapse.js','app\live-speech-volume-runtime.js','app\owl-wake-names-runtime.js','app\voice-live-runtime.js','app\owl-audio-runtime.js','app\owl-voice-chrome-runtime.js','app\owl-event-announce-runtime.js','app\owl-chat.js')
$homeLegacyParts = @('app\assets\home-console-art.js','app\home-console.js','app\home-assistants.js','app\flow-home.js')
$preservedHomeConsole = ''
if (-not $ValidateOnly -and (Test-Path -LiteralPath $htmlPath)) {
  $htmlPreview = [IO.File]::ReadAllText($htmlPath)
  if ($htmlPreview -match '(?s)/\* VABES_HOME_CONSOLE_START \*/[\s\S]*?/\* VABES_HOME_CONSOLE_END \*/\r?\n?') {
    $preservedHomeConsole = $Matches[0]
  }
}
$scripts = @('globalThis.VabesOwlAudioAssets = ' + ($audioMap | ConvertTo-Json -Depth 5 -Compress) + ';','globalThis.VabesSoundCatalog = ' + ($safeCatalog | ConvertTo-Json -Depth 8 -Compress) + ';','for (const [role,id] of Object.entries(globalThis.VabesSoundCatalog.defaultByRole)) globalThis.VabesOwlAudioAssets[role] = globalThis.VabesOwlAudioAssets[id];')
foreach ($part in $parts) {
  if ($preservedHomeConsole -and ($homeLegacyParts -contains $part)) { continue }
  if ($part -eq 'app\overview-collapse.js' -and $preservedHomeConsole) {
    $scripts += $preservedHomeConsole
    $scripts += [IO.File]::ReadAllText((Join-Path $projectRoot 'app\flow-home.js'), [Text.UTF8Encoding]::new($false))
  }
  $scripts += [IO.File]::ReadAllText((Join-Path $projectRoot $part), [Text.UTF8Encoding]::new($false))
}
$embedSource = $scripts -join "`n"
$embedTemp = Join-Path ([IO.Path]::GetTempPath()) ("vabes-embed-" + [guid]::NewGuid().ToString("n") + ".js")
try {
  [IO.File]::WriteAllText($embedTemp, $embedSource, [Text.UTF8Encoding]::new($false))
  & node -e "try { new (require('node:vm').Script)(require('node:fs').readFileSync(process.argv[1],'utf8'), {filename:'embedded-owl-assets.js'}); } catch (error) { console.error('Embedded assets syntax invalid: '+error.message); process.exit(1); }" $embedTemp
} finally {
  if (Test-Path -LiteralPath $embedTemp) { Remove-Item -LiteralPath $embedTemp -Force -ErrorAction SilentlyContinue }
}
if ($LASTEXITCODE -ne 0) { throw 'Embedded owl scripts failed classic-script syntax validation; HTML was not changed.' }
if ($ValidateOnly) { Write-Output 'Validated ten embedded bank WAVs, five roles, catalog, aliases, and script sources. HTML was not changed.'; return }
$content = "<!-- VABES_OWL_ASSETS_START -->`n<script>`n" + ($scripts -join "`n") + "`n</script>`n<!-- VABES_OWL_ASSETS_END -->"
$html = [IO.File]::ReadAllText($htmlPath)
$pattern = '(?s)<!-- VABES_OWL_ASSETS_START -->.*?<!-- VABES_OWL_ASSETS_END -->'
if ($html -match $pattern) { $html = [regex]::Replace($html,$pattern,[Text.RegularExpressions.MatchEvaluator]{ param($match) $content }) }
else { $position = $html.IndexOf('<script>'); if ($position -lt 0) { throw 'Dashboard script marker missing.' }; $html = $html.Insert($position,$content+"`n") }
[IO.File]::WriteAllText($htmlPath,$html,[Text.UTF8Encoding]::new($false))
Write-Output 'Embedded the Vabes owl, ten sound bank WAVs, catalog, and dashboard bridge assets.'
