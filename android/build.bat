@echo off
rem Build the HarmonyOS-compatible APK (no Gradle required).
rem Double-click this file, or run from cmd.
rem Step 4 (dex) is done by a separate .bat because d8 resolves java.exe
rem relative to the calling batch file and breaks inside nested cmd chains.

cd /d "%~dp0"

echo [1/8] clean
if exist compiled.zip del /q compiled.zip
if exist unsigned.apk del /q unsigned.apk
if exist packed.apk   del /q packed.apk
if exist aligned.apk  del /q aligned.apk
if exist IronCurtain.apk del /q IronCurtain.apk
if exist classes rmdir /s /q classes
if exist dex rmdir /s /q dex
if exist gen rmdir /s /q gen
mkdir classes
mkdir dex
mkdir gen

call dex_step.bat || goto fail

call align_sign.bat || goto fail

echo.
echo BUILD OK: IronCurtain.apk
dir /b IronCurtain.apk
goto end

:fail
echo.
echo BUILD FAILED
exit /b 1

:end
