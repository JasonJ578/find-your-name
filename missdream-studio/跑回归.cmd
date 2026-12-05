@echo off
chcp 65001 >nul
setlocal
set "PS1=%~dp0dev\run-regression.ps1"
if not exist "%PS1%" (
  echo [X] dev\run-regression.ps1 not found. Do not move this file away from the project root.
  pause
  exit /b 1
)
powershell -NoProfile -ExecutionPolicy Bypass -File "%PS1%"
exit /b %errorlevel%
