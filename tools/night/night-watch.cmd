@echo off
chcp 65001 >nul
rem Night conveyor watch (architect Vabes, 06.12): run in a Herdr pane
powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -Command "& ([scriptblock]::Create((Get-Content -Raw -Encoding UTF8 -LiteralPath '%~dp0night-watch.ps1')))"
