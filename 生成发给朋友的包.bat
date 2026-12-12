@echo off
chcp 65001 >nul
title 铁幕博弈 · 联机版下载

echo.
echo   正在为你重新生成安装包...
echo.

cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -Command "$p = '.'; $tmp = Join-Path $env:TEMP ('ic_pkg_' + [guid]::NewGuid().ToString('N')); New-Item -ItemType Directory -Force -Path (Join-Path $tmp '铁幕博弈_联机版') | Out-Null; foreach ($x in @('index.html','mobile.html','css','js','assets','server','package.json','README.md','发给朋友_说明.md','启动联机服务器.bat')) { Copy-Item -LiteralPath (Join-Path $p $x) -Destination (Join-Path $tmp '铁幕博弈_联机版') -Recurse -Force }; Copy-Item -LiteralPath (Join-Path $p 'game.html') -Destination (Join-Path $tmp '铁幕博弈_联机版\铁幕博弈_单文件版.html') -Force; $out = Join-Path $p '发给朋友_铁幕博弈联机版.zip'; if (Test-Path $out) { Remove-Item $out -Force }; Compress-Archive -Path (Join-Path $tmp '铁幕博弈_联机版') -DestinationPath $out -CompressionLevel Optimal; Remove-Item $tmp -Recurse -Force"

echo.
echo   完成！文件：发给朋友_铁幕博弈联机版.zip
echo   把这个 zip 直接发给她即可。
echo.
pause
