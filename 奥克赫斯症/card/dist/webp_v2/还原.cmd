@echo off
cd /d "%~dp0"
node "%~dp0restore.cjs"
if errorlevel 1 (pause & exit /b 1)
pause
