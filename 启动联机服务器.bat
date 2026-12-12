@echo off
chcp 65001 >nul
title 铁幕博弈 · 联机服务器
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo   未检测到 Node.js。
  echo   请先安装 Node.js（https://nodejs.org 选择 LTS 版本），
  echo   安装后再双击本文件即可。
  echo.
  pause
  exit /b
)
echo.
echo   正在启动联机服务器...
echo   启动后网页会自动打开，把网址和房号发给朋友即可联机。
echo   关闭此窗口即停止服务器。
echo.
start "" http://127.0.0.1:8080/
node server/server.js 8080
pause
