@echo off
chcp 65001 >nul
title Iron Curtain - Host Server
setlocal

echo.
echo ================================================================
echo   Iron Curtain  -  Host a Room
echo ================================================================
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo [!] Node.js not found.
  echo     Install it first: https://nodejs.org  ^(choose LTS^)
  echo.
  pause
  exit /b 1
)

rem ---- make sure server.js exists next to this file ----
if not exist "%~dp0server\server.js" (
  echo [!] server\server.js not found.
  echo     Put this .bat in the game folder ^(next to index.html^).
  echo.
  pause
  exit /b 1
)

set PORT=6642

echo [1/2] Starting game server on port %PORT% ...
echo       Keep this window OPEN while playing.
echo.

start "Iron Curtain Server" /D "%~dp0" cmd /k "node server\server.js %PORT%"

timeout /t 3 >nul

echo [2/2] Checking for Cloudflare tunnel ...
where cloudflared >nul 2>nul
if errorlevel 1 (
  echo.
  echo   cloudflared not found - LAN only mode.
  echo.
  echo   To let friends across the internet join, install it once:
  echo       winget install --id Cloudflare.cloudflared
  echo   then run this file again.
  echo.
  echo   Local links:
  echo       http://127.0.0.1:%PORT%/
  echo.
  pause
  exit /b 0
)

echo       Tunnel will print a public https link below.
echo       Send that link to your friends - they can join directly.
echo.
cloudflared tunnel --url http://localhost:%PORT%

echo.
pause
