@echo off
title Iron Curtain - Host Server
setlocal

cd /d "%~dp0"

echo.
echo ================================================================
echo   Iron Curtain  -  Host a Room
echo ================================================================
echo.

rem ---------- locate node.exe ----------
set "NODE="
if exist "%ProgramFiles%\nodejs\node.exe" set "NODE=%ProgramFiles%\nodejs\node.exe"
if not defined NODE if exist "%ProgramFiles(x86)%\nodejs\node.exe" set "NODE=%ProgramFiles(x86)%\nodejs\node.exe"
if not defined NODE if exist "%LOCALAPPDATA%\Programs\nodejs\node.exe" set "NODE=%LOCALAPPDATA%\Programs\nodejs\node.exe"
if not defined NODE for /f "delims=" %%N in ('where node 2^>nul') do if not defined NODE set "NODE=%%N"

if not defined NODE goto NONODE
echo Node:        ok

rem ---------- locate cloudflared ----------
set "CF="
if exist "%ProgramFiles(x86)%\cloudflared\cloudflared.exe" call :setcf "%ProgramFiles(x86)%\cloudflared\cloudflared.exe"
if not defined CF if exist "%ProgramFiles%\cloudflared\cloudflared.exe" call :setcf "%ProgramFiles%\cloudflared\cloudflared.exe"
if not defined CF if exist "%LOCALAPPDATA%\Microsoft\WinGet\Links\cloudflared.exe" call :setcf "%LOCALAPPDATA%\Microsoft\WinGet\Links\cloudflared.exe"
if not defined CF for /f "delims=" %%C in ('where cloudflared 2^>nul') do if not defined CF call :setcf "%%C"

if not defined CF goto SERVERSETUP
echo Tunnel:      ok
goto SERVERSETUP

:NONODE
echo.
echo [!] Node.js not found.
echo.
echo     Install it with:   winget install OpenJS.NodeJS.LTS
echo     Or download from:  https://nodejs.org
echo.
echo     Close this window, then run this file again.
echo.
pause
exit /b 1

:SERVERSETUP
rem ---------- locate server.js (search this folder first, then one level of subfolders) ----------
set "SRV="
set "SRVDIR="
if exist "%~dp0server\server.js" set "SRV=%~dp0server\server.js"
if not defined SRV if exist "%~dp0..\server\server.js" set "SRV=%~dp0..\server\server.js"
if defined SRV goto GOTSRV

for /d %%D in ("%~dp0*") do if not defined SRV if exist "%%D\server\server.js" set "SRV=%%D\server\server.js"
if defined SRV goto GOTSRV

echo.
echo [!] server\server.js was not found.
echo.
echo     Put this .bat inside the game folder (the one containing index.html),
echo     or inside the folder that contains a "server" directory.
echo.
pause
exit /b 1

:GOTSRV
for %%S in ("%SRV%") do set "SRVDIR=%%~dpS"
echo Server:      ok
echo.


set PORT=6642

echo [1/2] Starting game server on port %PORT% ...
echo       A second window will open. KEEP IT OPEN while playing.
echo.
rem Start node directly (no cmd /k) - safest for paths with spaces and CJK chars
start "Iron Curtain Server" /D "%SRVDIR%" "%NODE%" "%SRV%" %PORT%

timeout /t 3 >nul

if not defined CF goto LANONLY

rem ---------- Ask before opening a tunnel (Cloudflare free tunnels are rate limited) ----------
echo ================================================================
echo   Server is running.
echo ================================================================
echo.
echo   LAN play  : friends on the same Wi-Fi open the address
echo               printed in the server window (192.168.x.x)
echo.
echo   Internet  : needs a public tunnel. Cloudflare's free
echo               "quick tunnel" is rate limited and often returns
echo               429. It may or may not work right now.
echo.
set /p ANSWER=Open Cloudflare tunnel now? (y/N)
if /i not "%ANSWER%"=="y" goto LANONLY

echo.
echo [2/2] Opening Cloudflare tunnel ...
echo.
"%CF%" tunnel --url http://localhost:%PORT%
echo.
echo Tunnel closed. The game server is still running in the other window.
pause
exit /b 0

:LANONLY
echo.
echo ================================================================
echo   LAN MODE ONLY  (cloudflared not installed)
echo ================================================================
echo.
echo   Friends on the SAME Wi-Fi can use the address printed in
echo   the server window, for example:
echo       http://192.168.1.10:%PORT%/
echo.
echo   To play over the internet, install the tunnel once:
echo       winget install Cloudflare.cloudflared
echo   then run this file again.
echo.
pause
exit /b 0

:setcf
if not defined CF set "CF=%~1"
goto :eof
