@echo off
rem Build the PURE NATIVE APK (no page rendering, only the JS rules engine).
setlocal
set WS=C:\Users\HP\Documents\deepseek-harness\default-workspace
set BT=%WS%\android_build\build-tools\android-14
set JAR=%WS%\android_build\platform\android-34-ext12\android.jar
set JDK=%WS%\android_build\jdk\jdk-17.0.21.1+2
set NODE=C:\Users\HP\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe
set PY=C:\Users\HP\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\python\python.exe
set JAVA_HOME=%JDK%
set PATH=%JDK%\bin;%PATH%
cd /d "%~dp0"

if exist build rmdir /s /q build
mkdir build
mkdir build\classes
mkdir build\dex
mkdir build\gen

"%PY%" "%~dp0..\tools\prepare_native.py" || exit /b 1

"%BT%\aapt2.exe" compile --dir res -o build\compiled.zip || exit /b 1
"%BT%\aapt2.exe" link -o build\unsigned.apk -I "%JAR%" --manifest AndroidManifest.xml --java build\gen build\compiled.zip || exit /b 1

pushd "%BT%"
call d8.bat --lib "%JAR%" --min-api 19 --release --output "%~dp0build\dex" "%~dp0build\classes\com\ironcurtain\game\MainActivity.class"
set RC=%ERRORLEVEL%
popd

"%JDK%\bin\javac.exe" -encoding UTF-8 -source 8 -target 8 -bootclasspath "%JAR%" -classpath "%JAR%" -nowarn -d build\classes src\com\ironcurtain\game\*.java || exit /b 1

pushd "%BT%"
call d8.bat --lib "%JAR%" --min-api 19 --release --output "%~dp0build\dex" "%~dp0build\classes\com\ironcurtain\game\MainActivity.class" "%~dp0build\classes\com\ironcurtain\game\GameView.class" "%~dp0build\classes\com\ironcurtain\game\Bridge.class"
set RC=%ERRORLEVEL%
popd
if not "%RC%"=="0" exit /b 1

"%NODE%" "%~dp0..\pack_apk.js" build\unsigned.apk build\dex\classes.dex assets build\packed.apk || exit /b 1
"%BT%\zipalign.exe" -f 4 build\packed.apk build\aligned.apk || exit /b 1
"%JDK%\bin\java.exe" -jar "%BT%\lib\apksigner.jar" sign --ks=..\ironcurtain.keystore --ks-pass=pass:ironcurtain2024 --key-pass=pass:ironcurtain2024 --min-sdk-version 19 --v1-signing-enabled true --v2-signing-enabled true --out IronCurtainNative.apk build\aligned.apk || exit /b 1
"%JDK%\bin\java.exe" -jar "%BT%\lib\apksigner.jar" verify --min-sdk-version 19 IronCurtainNative.apk || exit /b 1
echo BUILD OK: IronCurtainNative.apk
endlocal
