@echo off
rem Build the reference-parity APK (same skeleton as sanguo_cards).
rem   minSdk21 / target34 / single assets/index.html / v1+v2+v3 / no crash hacks
setlocal
set WS=C:\Users\HP\Documents\deepseek-harness\default-workspace
set BT=%WS%\android_build\build-tools\android-14
set JAR=%WS%\android_build\platform\android-34-ext12\android.jar
set JDK=%WS%\android_build\jdk\jdk-17.0.21.1+2
set NODE=C:\Users\HP\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe
set JAVA_HOME=%JDK%
set PATH=%JDK%\bin;%PATH%
cd /d "%~dp0"

if exist build rmdir /s /q build
mkdir build
mkdir build\classes
mkdir build\dex
mkdir build\gen

rem 1) web -> single file index.html
"%NODE%" "%~dp0..\..\tools\build_single.js" || exit /b 1
copy /y "%~dp0..\..\game-online.html" "%~dp0assets\index.html" >nul || exit /b 1

rem 2) resources
"%BT%\aapt2.exe" compile --dir res -o build\compiled.zip || exit /b 1
"%BT%\aapt2.exe" link -o build\unsigned.apk -I "%JAR%" --manifest AndroidManifest.xml --java build\gen build\compiled.zip || exit /b 1

rem 3) java -> class
"%JDK%\bin\javac.exe" -encoding UTF-8 -source 8 -target 8 -bootclasspath "%JAR%" -classpath "%JAR%" -nowarn -d build\classes src\com\ironcurtain\game\MainActivity.java || exit /b 1

rem 4) class -> dex (run inside build-tools so d8 finds java)
pushd "%BT%"
call d8.bat --lib "%JAR%" --min-api 21 --release --output "%~dp0build\dex" "%~dp0build\classes\com\ironcurtain\game\MainActivity.class"
set RC=%ERRORLEVEL%
popd
if not "%RC%"=="0" exit /b 1

rem 5) pack (copy entries + append dex/assets)
"%NODE%" "%~dp0..\pack_apk.js" build\unsigned.apk build\dex\classes.dex assets build\packed.apk || exit /b 1

rem 6) align + sign v1+v2+v3
"%BT%\zipalign.exe" -f 4 build\packed.apk build\aligned.apk || exit /b 1
"%JDK%\bin\java.exe" -jar "%BT%\lib\apksigner.jar" sign --ks=..\ironcurtain.keystore --ks-pass=pass:ironcurtain2024 --key-pass=pass:ironcurtain2024 --min-sdk-version 21 --v1-signing-enabled true --v2-signing-enabled true --v3-signing-enabled true --out IronCurtainShell.apk build\aligned.apk || exit /b 1
"%JDK%\bin\java.exe" -jar "%BT%\lib\apksigner.jar" verify --min-sdk-version 21 IronCurtainShell.apk || exit /b 1

echo BUILD OK
endlocal
