# Independent recovery of the local Vabes board. Do not call the legacy launchers here.
$script:VabesRoot = [IO.Path]::GetFullPath((Split-Path -Parent $PSScriptRoot))
$script:VabesMonitor = Join-Path $script:VabesRoot 'app\monitor.mjs'
. (Join-Path $PSScriptRoot 'lanes-runtime.ps1')
Import-VabesLanesRuntimeEnv -Root $script:VabesRoot
$script:VabesNodePaths = @((Join-Path $script:VabesRoot 'node\node.exe'))
if ($env:VABES_TOOL_DIRS) {
    foreach ($part in $env:VABES_TOOL_DIRS.Split(';')) {
        $dir = $part.Trim()
        if ($dir) { $script:VabesNodePaths += (Join-Path $dir 'node.exe') }
    }
}

function Read-BoardStatus {
    $response = $null; $reader = $null
    try {
        $request = [Net.HttpWebRequest]::Create('http://127.0.0.1:7090/api/status')
        $request.Proxy = $null
        $request.AllowAutoRedirect = $false
        $request.Timeout = 2000
        $request.ReadWriteTimeout = 2000
        $response = $request.GetResponse()
        if ($response.StatusCode -ne [Net.HttpStatusCode]::OK -or $response.ContentType -notmatch '^application/json(?:;|$)') { return }
        $reader = [IO.StreamReader]::new($response.GetResponseStream(), [Text.Encoding]::UTF8)
        $text = [Text.StringBuilder]::new()
        $buffer = [char[]]::new(8192)
        $clock = [Diagnostics.Stopwatch]::StartNew()
        while (($read = $reader.Read($buffer, 0, $buffer.Length)) -gt 0) {
            if ($clock.ElapsedMilliseconds -gt 2000 -or $text.Length + $read -gt 8388608) { return }
            [void]$text.Append($buffer, 0, $read)
        }
        $status = $text.ToString() | ConvertFrom-Json -ErrorAction Stop
        if ($status.version -is [string] -and $status.version -match '^\d+\.\d+\.\d+(?:[-+][\w.-]+)?$' -and
            ($status.started -is [long] -or $status.started -is [int]) -and $status.started -gt 0 -and
            $status.projects -is [array] -and $status.lanes -is [array]) { return $status }
    } catch {
        return
    } finally {
        if ($reader) { $reader.Dispose() }
        if ($response) { $response.Dispose() }
    }
}

function ConvertFrom-BoardSocketTable([string]$text) {
    foreach ($line in ($text -split '\r?\n')) {
        if ($line -match '^\s*TCP\s+(?:127\.0\.0\.1|0\.0\.0\.0|\[::\]|\[::1\]):7090\s+(?:0\.0\.0\.0|\[::\]):0\s+\S+\s+(?<pid>[1-9]\d*)\s*$') {
            [int]$Matches.pid
        }
    }
}

function Get-BoardListenerIds {
    # netstat exposes listener owners even when Get-NetTCPConnection omits them.
    $netstat = Join-Path ([Environment]::SystemDirectory) 'netstat.exe'
    $info = [Diagnostics.ProcessStartInfo]::new($netstat, '-ano')
    $info.UseShellExecute = $false
    $info.CreateNoWindow = $true
    $info.WindowStyle = [Diagnostics.ProcessWindowStyle]::Hidden
    $info.RedirectStandardOutput = $true
    $table = [Diagnostics.Process]::Start($info)
    try {
        $read = $table.StandardOutput.ReadToEndAsync()
        if (!$table.WaitForExit(1500)) {
            $table.Kill()
            throw 'The listener table could not be read in time.'
        }
        if ($table.ExitCode -ne 0 -or !$read.Wait(250)) { throw 'The listener table could not be read.' }
        ConvertFrom-BoardSocketTable ($read.GetAwaiter().GetResult()) | Select-Object -Unique
    } finally { $table.Dispose() }
}

function Test-ExclusiveLoopbackPort([int]$port) {
    $probe = [Net.Sockets.TcpListener]::new([Net.IPAddress]::Loopback, $port)
    try {
        $probe.ExclusiveAddressUse = $true
        $probe.Start(1)
        return $true
    } catch {
        return $false
    } finally {
        $probe.Stop()
    }
}

function Test-BoardOwner($record, [string]$monitor, [string[]]$knownNodes) {
    if (!$record -or !$record.ExecutablePath -or !$record.CommandLine -or $record.CreationDate -isnot [DateTime]) { return $false }
    if ($record.ExecutablePath -notin $knownNodes) { return $false }
    $command = [regex]::Match($record.CommandLine, '^[ \t]*(?:"(?<exe>[^"\r\n]+)"|(?<exe>[^"\s]+))[ \t]+(?:"(?<entry>[^"\r\n]+)"|(?<entry>[^"\s]+))[ \t]*$')
    return $command.Success -and $command.Groups['exe'].Value -ieq $record.ExecutablePath -and
        $command.Groups['entry'].Value -ieq $monitor
}

function Get-BoardNode([string]$monitor, [string[]]$knownNodes) {
    if (!(Test-Path -LiteralPath $monitor -PathType Leaf)) { throw 'The allowlisted Vabes monitor is missing.' }
    foreach ($path in @((Split-Path -Parent $monitor), $monitor)) {
        if ((Get-Item -LiteralPath $path -Force).Attributes -band [IO.FileAttributes]::ReparsePoint) { throw 'The Vabes monitor path is a reparse point.' }
    }
    foreach ($node in $knownNodes) {
        if (Test-Path -LiteralPath $node -PathType Leaf) {
            if (!((Get-Item -LiteralPath $node -Force).Attributes -band [IO.FileAttributes]::ReparsePoint)) { return $node }
        }
    }
    throw 'An allowlisted Node executable is required to recover the board.'
}

function Start-BoardMonitor([string]$node, [string]$monitor) {
    # Adjust only this helper's inherited environment. Preserve existing registry and lane configuration.
    $env:LOOPS_MONITOR_PORT = '7090'
    $env:NODE_OPTIONS = ''
    $toolPathDirs = @()
    if ($env:VABES_TOOL_DIRS) {
        foreach ($part in $env:VABES_TOOL_DIRS.Split(';')) {
            $d = $part.Trim()
            if ($d) { $toolPathDirs += $d }
        }
    }
    foreach ($directory in @(
        (Join-Path $env:LOCALAPPDATA 'cursor-agent'),
        (Join-Path $env:LOCALAPPDATA 'Programs\cursor\resources\app\bin')
    ) + $toolPathDirs) {
        if ((Test-Path -LiteralPath $directory -PathType Container) -and $directory -notin ($env:PATH -split ';')) {
            $env:PATH = "$directory;$env:PATH"
        }
    }
    $env:VABES_RESTART_BY = 'recover-monitor.ps1'; $env:VABES_RESTART_REASON = 'recover'
    Start-Process -FilePath $node -ArgumentList ('"' + $monitor + '"') -WorkingDirectory (Split-Path -Parent $monitor) -WindowStyle Hidden -PassThru -ErrorAction Stop
}

function Get-BoardOccupancy([string]$monitor, [string[]]$knownNodes) {
    $listeners = @(Get-BoardListenerIds)
    if ($listeners.Count -gt 1) { return @{ state = 'occupied' } }
    if ($listeners.Count -eq 1) {
        $record = Get-CimInstance -ClassName Win32_Process -Filter "ProcessId=$($listeners[0])" -OperationTimeoutSec 2 -ErrorAction Stop
        if (!$record -or !$record.ExecutablePath -or !$record.CommandLine -or $record.CreationDate -isnot [DateTime]) { return @{ state = 'unknown' } }
        if (!(Test-BoardOwner $record $monitor $knownNodes)) { return @{ state = 'occupied' } }
        return @{ state = 'core'; owner = @{ pid = [int]$record.ProcessId; created = $record.CreationDate.Ticks } }
    }
    # The monitor might be alive without having bound its listening socket yet.
    $records = @(Get-CimInstance -ClassName Win32_Process -Filter "Name='node.exe'" -OperationTimeoutSec 2 -ErrorAction Stop)
    foreach ($record in $records) {
        if ($record.ExecutablePath -and $record.ExecutablePath -notin $knownNodes) { continue }
        if (!$record.ExecutablePath -or !$record.CommandLine -or $record.CreationDate -isnot [DateTime]) { return @{ state = 'unknown' } }
        if (Test-BoardOwner $record $monitor $knownNodes) {
            return @{ state = 'core'; owner = @{ pid = [int]$record.ProcessId; created = $record.CreationDate.Ticks } }
        }
    }
    if (!(Test-ExclusiveLoopbackPort 7090)) { return @{ state = 'unknown' } }
    return @{ state = 'free' }
}

function Test-VerifiedBoardListener($owner, [string]$monitor, [string[]]$knownNodes) {
    $listeners = @(Get-BoardListenerIds)
    if ($listeners.Count -ne 1 -or $listeners[0] -ne $owner.pid) { return $false }
    $record = Get-CimInstance -ClassName Win32_Process -Filter "ProcessId=$($owner.pid)" -OperationTimeoutSec 2 -ErrorAction Stop
    return (Test-BoardOwner $record $monitor $knownNodes) -and $record.CreationDate.Ticks -eq $owner.created
}

function Read-VerifiedBoardStatus($owner, [string]$monitor, [string[]]$knownNodes) {
    if (!(Test-VerifiedBoardListener $owner $monitor $knownNodes)) { return }
    $status = Read-BoardStatus
    if ($status -and (Test-VerifiedBoardListener $owner $monitor $knownNodes)) { return $status }
}

function Wait-BoardReady($process) {
    $clock = [Diagnostics.Stopwatch]::StartNew()
    while ($clock.ElapsedMilliseconds -lt 15000) {
        if ($process.HasExited) { return @{ state = 'exited' } }
        $listeners = @(Get-BoardListenerIds)
        if ($listeners.Count -gt 0) {
            if ($listeners.Count -ne 1 -or $listeners[0] -ne $process.Id) { return @{ state = 'owner-mismatch' } }
            $status = Read-BoardStatus
            $listeners = @(Get-BoardListenerIds)
            if ($process.HasExited) { return @{ state = 'exited' } }
            if ($listeners.Count -gt 0 -and ($listeners.Count -ne 1 -or $listeners[0] -ne $process.Id)) {
                return @{ state = 'owner-mismatch' }
            }
            if ($status -and $listeners.Count -eq 1) {
                return @{ state = 'ready'; listenerPid = $process.Id; status = (ConvertTo-BoardStatusObservation $status) }
            }
        }
        Start-Sleep -Milliseconds 350
    }
    return @{ state = 'timeout' }
}

function Stop-NewBoardMonitor($process) {
    if ($process.HasExited) { return }
    $process.Kill()
    if (!$process.WaitForExit(5000)) { throw 'The newly started board process did not exit.' }
}

function ConvertTo-BoardStatusObservation($status) {
    if ($status) { return @{ version = $status.version; started = $status.started; projects = @(); lanes = @() } }
}

function Start-BoardStartupRunner([string]$node, [string]$runner) {
    $info = [Diagnostics.ProcessStartInfo]::new($node, ('"' + $runner + '"'))
    $info.WorkingDirectory = $PSScriptRoot
    $info.UseShellExecute = $false
    $info.CreateNoWindow = $true
    $info.WindowStyle = [Diagnostics.ProcessWindowStyle]::Hidden
    $info.RedirectStandardInput = $true
    $info.RedirectStandardOutput = $true
    $info.EnvironmentVariables.Remove('NODE_OPTIONS')
    return [Diagnostics.Process]::Start($info)
}

function Invoke-VabesBoardRecovery([string]$monitor, [string[]]$knownNodes) {
    $node = Get-BoardNode $monitor $knownNodes
    $runner = Join-Path $PSScriptRoot 'core-startup-runner.mjs'
    $library = Join-Path (Split-Path -Parent $monitor) 'lib'
    foreach ($path in @($runner, $library, (Join-Path $library 'core-startup.mjs'))) {
        if ((Get-Item -LiteralPath $path -Force -ErrorAction Stop).Attributes -band [IO.FileAttributes]::ReparsePoint) {
            throw 'The recovery coordinator path is a reparse point.'
        }
    }

    $coordinator = Start-BoardStartupRunner $node $runner
    if (!$coordinator) { throw 'The recovery coordinator could not be started.' }
    $process = $null
    $handleHeld = $false
    $keepProcess = $false
    $stopAttempted = $false
    $inspection = $null
    $ready = $null
    try {
        # Each round sends at most one fixed action; no caller data is executed.
        for ($round = 0; $round -lt 6; $round++) {
            $read = $coordinator.StandardOutput.ReadLineAsync()
            if (!$read.Wait(5000)) { throw 'The recovery coordinator did not reply.' }
            $line = $read.GetAwaiter().GetResult()
            if (!$line -or $line.Length -gt 4096) { throw 'Invalid recovery coordinator response.' }
            $message = $line | ConvertFrom-Json -ErrorAction Stop
            if ($message.op -ceq 'done') {
                $outcome = $message.outcome
                $coordinator.StandardInput.Close()
                if (!$coordinator.WaitForExit(5000) -or $coordinator.ExitCode -ne 0) { throw 'The recovery coordinator did not exit cleanly.' }
                if ($process -and !$handleHeld) { throw 'The new core handle could not be retained; cleanup could not be verified.' }
                if ($outcome.status -ceq 'started') {
                    if (!$process -or $process.HasExited -or $ready.state -cne 'ready' -or
                        $outcome.pid -ne $process.Id -or $outcome.version -cne $ready.status.version -or
                        $outcome.started -ne $ready.status.started) { throw 'The recovery coordinator did not confirm the started process.' }
                    $keepProcess = $true
                }
                return $outcome
            }
            try {
                $value = $null
                switch -CaseSensitive ($message.op) {
                    'inspect' { $inspection = Get-BoardOccupancy $monitor $knownNodes; $value = $inspection }
                    'status' {
                        if ($inspection.state -cne 'core') { throw 'Missing verified core.' }
                        $value = ConvertTo-BoardStatusObservation (Read-VerifiedBoardStatus $inspection.owner $monitor $knownNodes)
                    }
                    'spawn' {
                        if ($process -or $inspection.state -cne 'free' -or
                            (Get-BoardOccupancy $monitor $knownNodes).state -cne 'free') {
                            throw 'The core can no longer be started safely.'
                        }
                        $process = Start-BoardMonitor $node $monitor
                        $null = $process.Handle
                        $handleHeld = $true
                        $value = @{ pid = $process.Id; startedAt = ([DateTimeOffset]$process.StartTime).ToUnixTimeMilliseconds() }
                    }
                    'ready' {
                        if (!$process) { throw 'Missing spawned core.' }
                        $ready = Wait-BoardReady $process
                        $value = $ready
                    }
                    'stop' {
                        if (!$handleHeld -or $stopAttempted) { throw 'Missing spawned core handle.' }
                        $stopAttempted = $true
                        Stop-NewBoardMonitor $process
                    }
                    default { throw 'Unknown recovery coordinator operation.' }
                }
                $reply = @{ ok = $true; value = $value }
            } catch {
                $reply = @{ ok = $false }
            }
            $coordinator.StandardInput.WriteLine(($reply | ConvertTo-Json -Compress -Depth 5))
            $coordinator.StandardInput.Flush()
        }
        throw 'The recovery coordinator exceeded its operation limit.'
    } finally {
        try {
            if (!$coordinator.HasExited) {
                $coordinator.Kill()
                if (!$coordinator.WaitForExit(5000)) { throw 'The recovery coordinator did not exit.' }
            }
        } finally {
            $coordinator.Dispose()
            if ($process) {
                try {
                    # Coordinator EOF can follow spawn before the JS side has a handle.
                    if ($handleHeld -and !$keepProcess -and !$stopAttempted) { Stop-NewBoardMonitor $process }
                } finally { $process.Dispose() }
            }
        }
    }
}


function Write-BoardRecoveryLog([string]$message) {
    try {
        $directory = Join-Path $script:VabesRoot '.tmp'
        if (!(Test-Path -LiteralPath $directory -PathType Container)) { New-Item -ItemType Directory -Path $directory -ErrorAction Stop | Out-Null }
        $file = Join-Path $directory 'board-recovery.log'
        foreach ($path in @($directory, $file)) {
            if ((Test-Path -LiteralPath $path) -and ((Get-Item -LiteralPath $path -Force).Attributes -band [IO.FileAttributes]::ReparsePoint)) { return }
        }
        Add-Content -LiteralPath $file -Value "$([DateTime]::UtcNow.ToString('o')) $message" -Encoding UTF8 -ErrorAction Stop
    } catch {}
}

if ($MyInvocation.InvocationName -ne '.') {
    $ErrorActionPreference = 'Stop'
    $expected = Join-Path $script:VabesRoot 'launch\recover-monitor.ps1'
    if ($args.Count -ne 0 -or $PSCommandPath -ine $expected) { exit 2 }
    foreach ($path in @($script:VabesRoot, $PSScriptRoot, $PSCommandPath)) {
        if ((Get-Item -LiteralPath $path -Force).Attributes -band [IO.FileAttributes]::ReparsePoint) { exit 2 }
    }
    $mutex = [Threading.Mutex]::new($false, 'Local\Vabes.BoardRecovery.7090')
    $held = $false
    try {
        try { $held = $mutex.WaitOne(0) } catch [Threading.AbandonedMutexException] { $held = $true }
        if (!$held) { Write-BoardRecoveryLog 'busy: another recovery owns the lock'; exit 3 }
        $outcome = Invoke-VabesBoardRecovery $script:VabesMonitor $script:VabesNodePaths
        switch -CaseSensitive ($outcome.status) {
            'already-running' { Write-BoardRecoveryLog "already healthy version=$($outcome.version)"; exit 0 }
            'started' { Write-BoardRecoveryLog "started pid=$($outcome.pid) version=$($outcome.version)"; exit 0 }
            'busy' { Write-BoardRecoveryLog "busy: $($outcome.reason)"; exit 3 }
            'failed' {
                $message = "failed: $($outcome.reason)"
                if ($outcome.cleanupFailed) { $message += '; cleanup of newly started board failed' }
                Write-BoardRecoveryLog $message
                exit 1
            }
            default { throw 'Invalid recovery coordinator outcome.' }
        }
    } catch {
        Write-BoardRecoveryLog ('failed: ' + ($_.Exception.Message -replace '[\r\n]+',' '))
        exit 1
    } finally {
        if ($held) { $mutex.ReleaseMutex() }
        $mutex.Dispose()
    }
}
