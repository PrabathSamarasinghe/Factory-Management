@echo off
title Galatura Desktop Installer
echo ============================================
echo   Galatura Factory Management - Desktop Setup
echo   Gateway: https://galatura-dev-gateway.onrender.com
echo ============================================
echo.
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0setup.ps1" %*
if errorlevel 1 (
  echo.
  echo [ERROR] Desktop setup failed. Review the error above.
  pause
  exit /b 1
)
echo.
echo [DONE] Setup is complete. Open the Galatura shortcut(s) on your Desktop.
pause
