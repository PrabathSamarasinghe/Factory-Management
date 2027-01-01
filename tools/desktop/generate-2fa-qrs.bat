@echo off
title Galatura 2FA QR Generator
node "%~dp0generate-2fa-qrs.mjs" %*
if errorlevel 1 (
  echo.
  echo [ERROR] Could not generate 2FA QR codes.
  pause
  exit /b 1
)
echo.
if exist "%~dp0..\..\QRs\index.html" start "" "%~dp0..\..\QRs\index.html"
pause
