# Vabes-owned, single-thread power request helper. Stdin and stdout are private pipes from the local monitor.
$ErrorActionPreference = 'Stop'

Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
public static class VabesPowerInterop {
    [DllImport("kernel32.dll", SetLastError = true)]
    public static extern uint SetThreadExecutionState(uint esFlags);

    [DllImport("user32.dll", SetLastError = true)]
    public static extern IntPtr SendMessageTimeout(
        IntPtr hWnd, uint Msg, IntPtr wParam, IntPtr lParam,
        uint fuFlags, uint uTimeout, out IntPtr lpdwResult);
}
'@

$continuous = [uint32]2147483648
$systemRequired = [uint32]1
$displayRequired = [uint32]2

function Write-ProtocolLine([hashtable]$message) {
    [Console]::Out.WriteLine(($message | ConvertTo-Json -Compress -Depth 4))
    [Console]::Out.Flush()
}

try {
    Write-ProtocolLine @{ type = 'ready' }
    while ($true) {
        $line = [Console]::In.ReadLine()
        if ($null -eq $line) { break }
        $id = 0
        try {
            $command = ConvertFrom-Json -InputObject $line -ErrorAction Stop
            if ($command.op -eq 'shutdown') { break }
            $id = [int]$command.id
            if ($id -le 0) { throw 'invalid-command-id' }
            $mode = [string]$command.mode
            $flags = $continuous
            switch ($mode) {
                'normal' { }
                'system-awake' { $flags = $continuous -bor $systemRequired }
                'system-and-display-awake' { $flags = $continuous -bor $systemRequired -bor $displayRequired }
                'system-awake-display-off-now' { $flags = $continuous -bor $systemRequired }
                default { throw 'invalid-mode' }
            }
            $previous = [VabesPowerInterop]::SetThreadExecutionState([uint32]$flags)
            if ($previous -eq 0) { throw 'execution-state-failed' }
            $monitorOffSent = $false
            if ($mode -eq 'system-awake-display-off-now') {
                $result = [IntPtr]::Zero
                $sent = [VabesPowerInterop]::SendMessageTimeout(
                    [IntPtr]65535, [uint32]274, [IntPtr]61808, [IntPtr]2,
                    [uint32]2, [uint32]500, [ref]$result)
                $monitorOffSent = ($sent -ne [IntPtr]::Zero)
            }
            Write-ProtocolLine @{ type = 'applied'; id = $id; mode = $mode; monitorOffSent = $monitorOffSent }
        } catch {
            $code = [string]$_.Exception.Message
            if ($code -notin @('invalid-command-id', 'invalid-mode', 'execution-state-failed')) {
                $code = 'helper-command-failed'
            }
            Write-ProtocolLine @{ type = 'error'; id = $id; error = $code }
        }
    }
} finally {
    # Clear this helper thread's request; other Vabes loop requests remain independent.
    [void][VabesPowerInterop]::SetThreadExecutionState($continuous)
}
