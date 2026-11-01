@echo off
rem Vabes site v2: build + upload + atomic switch + public verification
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0deploy-site-v2.ps1"
echo.
echo Exit code: %ERRORLEVEL%
pause
