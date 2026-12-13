@echo off
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0setup.ps1"
if errorlevel 1 (
  echo.
  echo Desktop setup failed. Review the error above.
  pause
  exit /b 1
)
echo.
echo Setup is complete. Open the Galatura shortcuts on your Desktop.
pause
