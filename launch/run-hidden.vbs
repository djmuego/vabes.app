Option Explicit

' Scheduled-task runner: wscript.exe //B run-hidden.vbs "<script.ps1>" [switches...]
' Runs the script with the same PowerShell flags the tasks used before, but with Run(..., 0): the console is created
' hidden, so no console or Windows Terminal window appears. Waits and returns the exit code (keeps IgnoreNew working).
Dim shell, commandLine, i
If WScript.Arguments.Count < 1 Then WScript.Quit 2
Set shell = CreateObject("WScript.Shell")
commandLine = Quote(shell.ExpandEnvironmentStrings("%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe")) & _
  " -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File " & Quote(WScript.Arguments(0))
For i = 1 To WScript.Arguments.Count - 1
  If InStr(WScript.Arguments(i), " ") > 0 Then
    commandLine = commandLine & " " & Quote(WScript.Arguments(i))
  Else
    commandLine = commandLine & " " & WScript.Arguments(i)
  End If
Next
WScript.Quit shell.Run(commandLine, 0, True)

Function Quote(value)
  Quote = Chr(34) & value & Chr(34)
End Function
