@echo off
title Iron Curtain - Host with Public Address
setlocal

cd /d "%~dp0"

echo.
echo ================================================================
echo   Iron Curtain  -  Host a Room  (public address mode)
echo ================================================================
echo.
echo   This runs the game server with a PUBLIC address baked in,
echo   so the "Copy invite" link works for friends over the internet.
echo.
echo   Example public address from SakuraFrp:
echo       abc123.sakurafrp.com:12345
echo.
echo   Leave empty to just use the LAN address.
echo.
set /p PUBADDR=Public address (host:port):

rem ---------- locate node ----------
set "NODE="
if exist "%ProgramFiles%\nodejs\node.exe" set "NODE=%ProgramFiles%\nodejs\node.exe"
if not defined NODE if exist "%ProgramFiles(x86)%\nodejs\node.exe" set "NODE=%ProgramFiles(x86)%\nodejs\node.exe"
if not defined NODE if exist "%LOCALAPPDATA%\Programs\nodejs\node.exe" set "NODE=%LOCALAPPDATA%\Programs\nodejs\node.exe"
if not defined NODE for /f "delims=" %%N in ('where node 2^>nul') do if not defined NODE set "NODE=%%N"

if not defined NODE goto NONODE

rem ---------- locate server.js ----------
set "SRV="
if exist "%~dp0server\server.js" set "SRV=%~dp0server\server.js"
if not defined SRV if exist "%~dp0..\server\server.js" set "SRV=%~dp0..\server\server.js"
if not defined SRV goto NOSRV
for %%S in ("%SRV%") do set "SRVDIR=%%~dpS"

set PORT=6642
if defined PUBADDR set "IC_PUBLIC_ADDR=%PUBADDR%"

echo.
if defined PUBADDR (
  echo Public address set:  %PUBADDR%
) else (
  echo Public address:      not set ^(LAN only^)
)
echo.
echo Starting server on port %PORT% ...
echo Keep this window OPEN. Press Ctrl+C to stop.
echo.
"%NODE%" "%SRV%" %PORT%
pause
exit /b 0

:NONODE
echo [!] Node.js not found. Install: winget install OpenJS.NodeJS.LTS
pause
exit /b 1

:NOSRV
echo [!] server\server.js not found next to this file.
echo     Put this .bat inside the game folder.
pause
exit /b 1
