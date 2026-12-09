@echo off
rem Vabes night conveyor launcher (Vabes architect, 2026-12-06): runs loop-main.ps1 as a script block and keeps start-up output in logs\launcher.log
setlocal
set "LOOP_HERE=%~dp0"
if not exist "%~dp0logs" mkdir "%~dp0logs"
echo %date% %time% start-loop.cmd >> "%~dp0logs\launcher.log"
powershell.exe -NoLogo -NoProfile -NonInteractive -ExecutionPolicy Bypass -Command "& ([scriptblock]::Create((Get-Content -Raw -Encoding UTF8 -LiteralPath '%~dp0loop-main.ps1')))" >> "%~dp0logs\launcher.log" 2>&1
echo %date% %time% powershell exit %errorlevel% >> "%~dp0logs\launcher.log"
