@echo off
chcp 65001 >nul
title vabes.app — забрать index.html из Луны
rem Пока Codex правит дизайн в D:\project\AI-Assistant-Luna\tools\loops-monitor, этой кнопкой забираем его index.html в текущий репозиторий (с резервной копией).
set "SRC=D:\project\AI-Assistant-Luna\tools\loops-monitor\index.html"
set "ROOT=%~dp0.."
set "DST=%ROOT%\app\index.html"
if not exist "%SRC%" (echo Нет файла %SRC% & pause & exit /b 1)
for /f "tokens=1-3 delims=.: " %%a in ("%time%") do set T=%%a%%b%%c
copy /y "%DST%" "%DST%.bak-%T%" >nul
copy /y "%SRC%" "%DST%" >nul && echo Готово: index.html обновлён из Луны, резервная копия рядом. Нажми F5 в табло.
pause
