# Load runtime.toolDirs from the same lanes.json paths as app/lib/monitor-lanes-path.mjs (AUD-19).
function Import-VabesLanesRuntimeEnv {
    param(
        [Parameter(Mandatory)]
        [string]$Root
    )
    if ($env:VABES_TOOL_DIRS) { return }
    $appDir = Join-Path $Root 'app'
    $lanesPath = $null
    if ($env:VABES_LANES_FILE) {
        $lanesPath = $env:VABES_LANES_FILE
    } else {
        $owl = if ($env:VABES_OWL_DIR) { $env:VABES_OWL_DIR } else { Join-Path $env:LOCALAPPDATA 'Vabes' }
        $owner = Join-Path $owl 'lanes.json'
        if (Test-Path -LiteralPath $owner) { $lanesPath = $owner }
        else { $lanesPath = Join-Path $appDir 'lanes.json' }
    }
    if (-not (Test-Path -LiteralPath $lanesPath)) { return }
    try {
        $cfg = Get-Content -LiteralPath $lanesPath -Raw -Encoding UTF8 | ConvertFrom-Json
        $dirs = @()
        if ($cfg.runtime -and $cfg.runtime.toolDirs) {
            foreach ($d in $cfg.runtime.toolDirs) {
                if ($null -eq $d) { continue }
                $t = $d.ToString().Trim()
                if ($t) { $dirs += $t }
            }
        }
        if ($dirs.Count) { $env:VABES_TOOL_DIRS = ($dirs -join ';') }
    } catch {}
}