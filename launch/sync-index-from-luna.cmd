@echo off
chcp 65001 >nul
title vabes.app — забрать index.html из Луны
rem Синхронизация index.html из внешнего Luna monitor (путь в VABES_LUNA_SYNC_SRC).
if not defined VABES_LUNA_SYNC_SRC (
  echo Set VABES_LUNA_SYNC_SRC to the Luna monitor index.html path.
  exit /b 1
)
set "SRC=%VABES_LUNA_SYNC_SRC%"
set "ROOT=%~dp0.."
set "DST=%ROOT%\app\index.html"
if not exist "%SRC%" (echo Нет файла %SRC% & pause & exit /b 1)
for /f "tokens=1-3 delims=.: " %%a in ("%time%") do set T=%%a%%b%%c
copy /y "%DST%" "%DST%.bak-%T%" >nul
copy /y "%SRC%" "%DST%" >nul && echo Готово: index.html обновлён из Луны, резервная копия рядом. Нажми F5 в табло.
pause
