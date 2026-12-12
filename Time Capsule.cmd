@echo off
setlocal
cd /d "%~dp0"
if not defined CAPSULE_HOME set "CAPSULE_HOME=E:\GPT-2 Time Capsule"
if not exist "%CAPSULE_HOME%\tmp" mkdir "%CAPSULE_HOME%\tmp"
set "TEMP=%CAPSULE_HOME%\tmp"
set "TMP=%TEMP%"
set "PYTHONUTF8=1"
"%CAPSULE_HOME%\venv\Scripts\python.exe" -B -s server.py %*
if errorlevel 1 pause
