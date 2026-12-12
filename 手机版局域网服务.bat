@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo.
echo   铁幕博弈 · 手机横屏版
echo   ---------------------------------------------
echo   1) 手机与电脑连接同一个 Wi-Fi
echo   2) 本机 IP 如下（看 IPv4 那一行）
echo.
ipconfig | findstr /i "IPv4"
echo.
echo   3) 手机浏览器打开： http://上面那个IP:8080/mobile.html
echo   4) 关闭本窗口即停止服务
echo   ---------------------------------------------
echo.
where python >nul 2>nul
if %errorlevel%==0 (
  python -m http.server 8080
) else (
  where py >nul 2>nul
  if %errorlevel%==0 (
    py -m http.server 8080
  ) else (
    echo 未找到 Python。可直接把整个文件夹拷到手机，用浏览器打开 mobile.html。
    pause
  )
)
