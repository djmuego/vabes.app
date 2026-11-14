param([string]$Node, [string]$CrashRunner)
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'recover-monitor.ps1')
$startRunner = (Get-Command Start-BoardStartupRunner).ScriptBlock
$monitor = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '../app/monitor.mjs'))
$created = Get-Date

function Get-BoardNode { return $Node }
function Start-BoardStartupRunner([string]$nodePath, [string]$runner) {
    if ($script:scenario -eq 'coordinator-eof') { $runner = $CrashRunner }
    & $startRunner $nodePath $runner
}
function Get-BoardListenerIds {
    $script:listenCount++
    switch ($script:scenario) {
        'existing' { 701 }
        'existing-replaced' { if ($script:listenCount -le 2) { 701 } else { 999 } }
        'foreign' { 999 }
        'start' { if ($script:child) { $script:child.Id } }
        'competing-listener' { if ($script:child) { 999 } }
        'race-before-spawn' { if ($script:listenCount -gt 1) { 999 } }
    }
}
function Test-ExclusiveLoopbackPort([int]$port) {
    if ($port -ne 7090) { throw 'Unexpected fixture port.' }
    return $script:scenario -ne 'bind-unverified'
}
function Get-CimInstance($ClassName, $Filter, $OperationTimeoutSec, $ErrorAction) {
    if ($Filter -eq 'ProcessId=701' -or ($Filter -eq "Name='node.exe'" -and $script:scenario -eq 'unbound-core')) {
        [pscustomobject]@{
            ProcessId = 701
            ExecutablePath = $Node
            CommandLine = '"' + $Node + '" "' + $monitor + '"'
            CreationDate = $created
        }
    }
    if ($Filter -eq 'ProcessId=999') {
        [pscustomobject]@{
            ProcessId = 999
            ExecutablePath = 'C:\Fixture\foreign.exe'
            CommandLine = 'foreign.exe'
            CreationDate = $created
        }
    }
}
function Read-BoardStatus {
    $script:probeCount++
    return [pscustomobject]@{
        version = '7.2.1'; started = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds(); projects = @(); lanes = @()
    }
}
function Start-BoardMonitor([string]$nodePath, [string]$entry) {
    if ($nodePath -ne $Node -or $entry -ne $monitor) { throw 'Unexpected fixture launch.' }
    $script:spawnCount++
    $script:child = [pscustomobject]@{ Id = 702; Handle = 7; StartTime = Get-Date; HasExited = $false }
    $script:child | Add-Member -MemberType ScriptMethod -Name Dispose -Value { $script:disposeCount++ }
    return $script:child
}
function Stop-NewBoardMonitor($process) {
    if (![Object]::ReferenceEquals($process, $script:child)) { throw 'Cleanup lost the original handle.' }
    $script:stopCount++
    $process.HasExited = $true
}

$sample = @'
  TCP    127.0.0.1:7090         0.0.0.0:0              LISTENING       701
  TCP    0.0.0.0:7090           0.0.0.0:0              ABHOEREN        701
  TCP    [::]:7090              [::]:0                 LISTENING       702
  TCP    [::1]:7090             [::1]:58000            ESTABLISHED     999
  TCP    127.0.0.1:60000        127.0.0.1:7090         ESTABLISHED     999
  TCP    127.0.0.1:7091         0.0.0.0:0              LISTENING       999
'@
$sockets = @(ConvertFrom-BoardSocketTable $sample | Select-Object -Unique)

$results = foreach ($name in @('existing','existing-replaced','foreign','unbound-core','bind-unverified',
    'start','race-before-spawn','competing-listener','coordinator-eof')) {
    $script:scenario = $name
    $script:child = $null
    $script:spawnCount = $script:stopCount = $script:disposeCount = $script:probeCount = $script:listenCount = 0
    try {
        $outcome = Invoke-VabesBoardRecovery $monitor @($Node)
    } catch {
        $outcome = @{ status = 'threw'; reason = $_.Exception.Message }
    }
    @{
        name = $name; outcome = $outcome; spawns = $script:spawnCount; stops = $script:stopCount
        disposals = $script:disposeCount; probes = $script:probeCount
    }
}
@{ sockets = $sockets; cases = @($results) } | ConvertTo-Json -Compress -Depth 8

