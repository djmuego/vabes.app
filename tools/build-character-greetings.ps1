# Generate provisional greetings using installed Windows voices; write streams only.
param([string]$ProjectRoot = (Split-Path -Parent $PSScriptRoot), [string[]]$HeroId = @())
$ErrorActionPreference = 'Stop'
if (Test-Path -LiteralPath (Join-Path $ProjectRoot 'brand/agents/voice-cast-v01.json')) {
 throw 'Hero voices are locked to ElevenLabs. This legacy Windows TTS generator is retired; use the voice-cast registry.'
}
Add-Type -AssemblyName System.Runtime.WindowsRuntime
Add-Type -AssemblyName System.Speech
$registryPath = Join-Path $ProjectRoot 'brand/agents/team-registry-v01.json'
$registry = Get-Content -LiteralPath $registryPath -Raw -Encoding UTF8 | ConvertFrom-Json
$outputRoot = Join-Path $ProjectRoot 'brand/agents/voice-greetings-v01'
$ffmpeg = Join-Path $ProjectRoot '.tmp/owl-audio-tools/imageio_ffmpeg/binaries/ffmpeg-win-x86_64-v7.1.exe'
if (!(Test-Path -LiteralPath $ffmpeg)) { throw 'Existing project FFmpeg is unavailable; no installation attempted.' }
$voiceType = [Windows.Media.SpeechSynthesis.SpeechSynthesizer, Windows.Media.SpeechSynthesis, ContentType=WindowsRuntime]
$streamType = [Windows.Media.SpeechSynthesis.SpeechSynthesisStream, Windows.Media.SpeechSynthesis, ContentType=WindowsRuntime]
$voices = $voiceType::AllVoices
$irina = $voices | Where-Object { $_.Id -eq 'HKEY_LOCAL_MACHINE\SOFTWARE\Microsoft\Speech_OneCore\Voices\Tokens\MSTTS_V110_ruRU_IrinaM' } | Select-Object -First 1
$pavel = $voices | Where-Object { $_.Id -eq 'HKEY_LOCAL_MACHINE\SOFTWARE\Microsoft\Speech_OneCore\Voices\Tokens\MSTTS_V110_ruRU_PavelM' } | Select-Object -First 1
if (!$irina -or !$pavel) { throw 'Confirmed local Russian voices are not both available.' }
$asTaskMethod = [System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.IsGenericMethodDefinition -and $_.GetParameters().Count -eq 1 } | Select-Object -First 1
$asSpeechTask = $asTaskMethod.MakeGenericMethod($streamType)
$desktop = New-Object System.Speech.Synthesis.SpeechSynthesizer
$zira = $desktop.GetInstalledVoices() | Where-Object { $_.Enabled -and $_.VoiceInfo.Culture.Name -eq 'en-US' -and $_.VoiceInfo.Name -eq 'Microsoft Zira Desktop' } | Select-Object -First 1
if (!$zira) { throw 'Confirmed local English voice Microsoft Zira Desktop is unavailable.' }
$desktop.SelectVoice($zira.VoiceInfo.Name)
$desktop.Rate = 0
$manifestPath = Join-Path $outputRoot 'manifest.json'
$previousManifest = if (Test-Path -LiteralPath $manifestPath) { Get-Content -LiteralPath $manifestPath -Raw -Encoding UTF8 | ConvertFrom-Json } else { $null }
$selectedHeroes = @($registry.characters | Where-Object { $HeroId.Count -eq 0 -or $_.id -in $HeroId })
if ($selectedHeroes.Count -eq 0 -or ($HeroId.Count -gt 0 -and $selectedHeroes.Count -ne $HeroId.Count)) { throw 'Unknown or duplicate selected hero ID.' }
if ($HeroId.Count -gt 0 -and !$previousManifest) { throw 'Targeted regeneration requires the previous manifest.' }
$entries = @()
foreach ($language in @('ru','en')) {
 $languageDir = Join-Path $outputRoot $language
 New-Item -ItemType Directory -Path $languageDir -Force | Out-Null
 foreach ($hero in $selectedHeroes) {
  $wav = Join-Path $languageDir ($hero.id + '.wav')
  $mp3 = Join-Path $languageDir ($hero.id + '.mp3')
  if ($language -eq 'ru') {
   $text = $hero.greetingRu
   $voice = if ($hero.id -in @('03-ada','05-evi','06-sofa')) { $irina } else { $pavel }
   $synth = New-Object Windows.Media.SpeechSynthesis.SpeechSynthesizer
   $synth.Voice = $voice
   $operation = $synth.SynthesizeTextToStreamAsync($text)
   $task = $asSpeechTask.Invoke($null,@($operation))
   $task.Wait()
   $speechStream = $task.Result
   $inputStream = [System.IO.WindowsRuntimeStreamExtensions]::AsStreamForRead($speechStream.GetInputStreamAt(0))
   $fileStream = [System.IO.File]::Create($wav)
   try { $inputStream.CopyTo($fileStream) } finally { $fileStream.Dispose(); $inputStream.Dispose(); $speechStream.Dispose(); $synth.Dispose() }
   $voiceName = $voice.DisplayName; $voiceId = $voice.Id
  } else {
   $text = $hero.greetingEn
   $desktop.SetOutputToWaveFile($wav)
   try { $desktop.Speak($text) } finally { $desktop.SetOutputToNull() }
   $voiceName = $zira.VoiceInfo.Name; $voiceId = $zira.VoiceInfo.Id
  }
  & $ffmpeg -hide_banner -loglevel error -y -i $wav -map_metadata -1 -ac 1 -ar 24000 -codec:a libmp3lame -b:a 64k $mp3
  if ($LASTEXITCODE -ne 0) { throw 'Existing FFmpeg could not encode a greeting.' }
  $progress = @(& $ffmpeg -hide_banner -loglevel error -i $mp3 -f null - -progress pipe:1)
  if ($LASTEXITCODE -ne 0) { throw 'Generated greeting failed decode validation.' }
  $timeLine = @($progress | Where-Object { $_ -like 'out_time_us=*' })[-1]
  $duration = [math]::Round(([double]($timeLine -split '=')[1] / 1000000), 3)
  $relative = $language + '/' + $hero.id
  $entries += [ordered]@{heroId=$hero.id;language=$language;text=$text;voiceName=$voiceName;voiceId=$voiceId;localOnly=$true;source=$relative+'.wav';audio=$relative+'.mp3';sourceSha256=(Get-FileHash -LiteralPath $wav -Algorithm SHA256).Hash.ToLower();sha256=(Get-FileHash -LiteralPath $mp3 -Algorithm SHA256).Hash.ToLower();bytes=(Get-Item -LiteralPath $mp3).Length;durationSeconds=$duration;generatedUtc=[DateTime]::UtcNow.ToString('o')}
 }
}
$desktop.Dispose()
if ($HeroId.Count -gt 0) {
 $newEntries = $entries
 $entries = @($previousManifest.clips | ForEach-Object {
  $oldEntry = $_
  $replacement = $newEntries | Where-Object { $_.heroId -eq $oldEntry.heroId -and $_.language -eq $oldEntry.language } | Select-Object -First 1
  if ($replacement) { $replacement } else { $oldEntry }
 })
}
$manifest = [ordered]@{schemaVersion=1;purpose='Provisional offline character introductions from installed local Windows voices';sourceRegistry='brand/agents/team-registry-v01.json';registrySha256=(Get-FileHash -LiteralPath $registryPath -Algorithm SHA256).Hash.ToLower();generatedUtc=[DateTime]::UtcNow.ToString('o');audioAuditioned=$false;clips=$entries;lastRegeneration=[ordered]@{heroIds=@($selectedHeroes.id);languages=@('ru','en');scope='Selected greetings only; installed local voices; no device output';generatedUtc=[DateTime]::UtcNow.ToString('o')}}
[System.IO.File]::WriteAllText((Join-Path $outputRoot 'manifest.json'),($manifest | ConvertTo-Json -Depth 8),[System.Text.UTF8Encoding]::new($false))
Write-Output ('Generated ' + ($selectedHeroes.Count * 2) + ' selected offline greeting files; retained manifest entries: ' + $entries.Count + '; no device output used.')
