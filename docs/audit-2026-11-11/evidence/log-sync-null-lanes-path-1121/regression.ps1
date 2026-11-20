param([string]$Baseline = 'D:\project\logs\_tools\sync-logs.ps1')
$ErrorActionPreference = 'Stop'
$baselineHash = '32b41ce7b6c81521dcc15e10f6e43d04490af18c9f223b037b0bbc4a0aafb725'
$fixedHash = '3c17eb23f5226b6939ebb4e08c8d2c87ad951a7e8ca5712addb10190ed3a22df'
$patch = Join-Path $PSScriptRoot 'sync-logs.patch'

function Assert-Equal($actual, $expected, $label) {
    if ($actual -ne $expected) { throw "$label expected [$expected], got [$actual]" }
}

function Test-Lanes($scriptFile, $fixture, $fixed) {
    $tokens = $null
    $parseErrors = $null
    $ast = [System.Management.Automation.Language.Parser]::ParseFile($scriptFile, [ref]$tokens, [ref]$parseErrors)
    Assert-Equal @($parseErrors).Count 0 'script parse errors'
    $catalogLiteral = "'D:\project\AI-Assistant-Luna\tools\loops-monitor\lanes.json'"
    $blocks = @($ast.EndBlock.Statements | Where-Object {
        $_ -is [System.Management.Automation.Language.TryStatementAst] -and $_.Extent.Text.Contains($catalogLiteral)
    })
    Assert-Equal $blocks.Count 1 'lane blocks'
    $block = [scriptblock]::Create($blocks[0].Extent.Text.Replace($catalogLiteral, '$catalogPath'))
    foreach ($helper in 'Add-Src','Mirror') {
        $definition = @($ast.EndBlock.Statements | Where-Object {
            $_ -is [System.Management.Automation.Language.FunctionDefinitionAst] -and $_.Name -eq $helper
        })
        Assert-Equal $definition.Count 1 "$helper definitions"
        . ([scriptblock]::Create($definition[0].Extent.Text))
    }

    # Mirror uses the robocopy summary for counts. Stand in for the binary and allow only fixture paths.
    function robocopy($src, $dst) {
        if (!$expectedRoutes.ContainsKey($src) -or $expectedRoutes[$src] -ne $dst) {
            throw "Unexpected fixture route: $src -> $dst"
        }
        Copy-Item -LiteralPath (Join-Path $src 'sample.txt') -Destination $dst -ErrorAction Stop
        'Dirs : 1 0 1 0 0 0'
        'Files : 1 1 0 0 0 0'
    }

    $L = Join-Path $fixture 'archive'
    $archive = $L
    $catalogPath = Join-Path $fixture 'lanes.json'
    $expectedRoutes = @{}
    $lanesForFixture = foreach ($n in 1,2) {
        $srcDir = Join-Path $fixture "project $n"
        $srcLogs = Join-Path $srcDir 'logs'
        [IO.Directory]::CreateDirectory($srcLogs) | Out-Null
        [IO.File]::WriteAllText((Join-Path $srcLogs 'sample.txt'), "lane $n")
        $expectedRoutes[$srcLogs] = Join-Path $archive ("vendor$n\loops\{0:D2}-p$n-example-lane" -f $n)
        [pscustomobject]@{n=$n; key="p$n"; lane='Example Lane'; vendor="vendor$n"; dir=$srcDir}
    }
    @{lanes=@($lanesForFixture)} | ConvertTo-Json | Set-Content -Encoding UTF8 -LiteralPath $catalogPath
    $script:sources = [ordered]@{}
    $script:errors = @()
    $rc = @()
    $ErrorActionPreference = 'Continue' # Same binding and error handling as the installed worker.
    . $block 2>$null
    $ErrorActionPreference = 'Stop'
    if (!$fixed) {
        Assert-Equal $errors.Count 1 'baseline warnings'
        if ($errors[0] -notmatch '^lanes\.json:.*Path' -or $L -is [string]) { throw "Unexpected baseline: $errors" }
        Assert-Equal $sources.Count 0 'baseline source counters'
        Assert-Equal (Test-Path -LiteralPath $archive) $false 'baseline archive'
        Write-Output "BASELINE 0 copied; root replaced by $($L.GetType().Name); $errors"
        return
    }
    Assert-Equal $errors.Count 0 'fixed warnings'
    Assert-Equal $L $archive 'archive root after both iterations'
    Assert-Equal $sources.loops.copied 2 'mirror count'
    foreach ($entry in $expectedRoutes.GetEnumerator()) {
        $expectedText = [IO.File]::ReadAllText((Join-Path $entry.Key 'sample.txt'))
        Assert-Equal ([IO.File]::ReadAllText((Join-Path $entry.Value 'sample.txt'))) $expectedText 'archived content'
    }
    Write-Output 'FIXED 2/2 synthetic files at their exact destinations; root preserved; 0 warnings'
}

Assert-Equal (Get-FileHash -LiteralPath $Baseline).Hash $baselineHash 'baseline SHA-256'
$tempParent = [IO.Path]::GetTempPath()
$tempName = 'vabes-log-sync-' + [guid]::NewGuid().ToString('N')
$fixture = Join-Path $tempParent $tempName
[IO.Directory]::CreateDirectory($fixture) | Out-Null
try {
    $candidate = Join-Path $fixture 'sync-logs.ps1'
    $diff = Get-Content -Encoding UTF8 -LiteralPath $patch
    $old = @($diff -cmatch '^-[^-]')
    $new = @($diff -cmatch '^\+[^+]')
    Assert-Equal $old.Count 1 'removed lines'
    Assert-Equal $new.Count 1 'added lines'
    $original = [IO.File]::ReadAllText($Baseline)
    $before = $old[0].Substring(1)
    Assert-Equal ([regex]::Matches($original, [regex]::Escape($before))).Count 1 'matching preimage lines'
    [IO.File]::WriteAllText($candidate, $original.Replace($before, $new[0].Substring(1)), [Text.Encoding]::UTF8)
    Assert-Equal (Get-FileHash -LiteralPath $candidate).Hash $fixedHash 'candidate SHA-256'
    Test-Lanes $Baseline $fixture $false
    Test-Lanes $candidate $fixture $true
} finally {
    $resolved = (Resolve-Path -LiteralPath $fixture).ProviderPath
    if ($resolved -ne [IO.Path]::GetFullPath((Join-Path $tempParent $tempName))) { throw 'Unexpected cleanup path' }
    Remove-Item -LiteralPath $resolved -Force -Recurse
}
