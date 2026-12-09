Option Explicit

' Silent bootstrap only. The dashboard and owl keep their own visible windows.
Dim shell, files, launchDir, scriptPath, powershellPath, commandLine
Set shell = CreateObject("WScript.Shell")
Set files = CreateObject("Scripting.FileSystemObject")
launchDir = files.GetParentFolderName(WScript.ScriptFullName)
scriptPath = files.BuildPath(launchDir, "start-monitor.ps1")
powershellPath = shell.ExpandEnvironmentStrings("%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe")
commandLine = Quote(powershellPath) & " -NoLogo -NoProfile -NonInteractive -WindowStyle Hidden -ExecutionPolicy Bypass -File " & Quote(scriptPath) & " -Background -OpenWindow -RequestedBy owner-shortcut -Reason shortcut"

On Error Resume Next
shell.Run commandLine, 0, False
If Err.Number <> 0 Then
  Dim failureCode, temporaryDir, logFile
  failureCode = Err.Number
  Err.Clear
  temporaryDir = files.BuildPath(files.GetParentFolderName(launchDir), ".tmp")
  If Not files.FolderExists(temporaryDir) Then files.CreateFolder temporaryDir
  Set logFile = files.OpenTextFile(files.BuildPath(temporaryDir, "loops-monitor-bootstrap.log"), 8, True)
  logFile.WriteLine CStr(Now) & " silent bootstrap failed: " & CStr(failureCode)
  logFile.Close
  WScript.Quit 1
End If
On Error GoTo 0

Function Quote(value)
  Quote = Chr(34) & value & Chr(34)
End Function
