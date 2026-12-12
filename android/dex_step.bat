@echo off
rem Compile resources, java and dex. Called by build.bat.
setlocal
set WS=C:\Users\HP\Documents\deepseek-harness\default-workspace
set BT=%WS%\android_build\build-tools\android-14
set JAR=%WS%\android_build\platform\android-34-ext12\android.jar
set JDK=%WS%\android_build\jdk\jdk-17.0.21.1+2
set JAVA_HOME=%JDK%
set PATH=%JDK%\bin;%PATH%

echo [2/8] aapt2 compile
"%BT%\aapt2.exe" compile --dir res -o compiled.zip || exit /b 1

echo [3/8] aapt2 link
"%BT%\aapt2.exe" link -o unsigned.apk -I "%JAR%" --manifest AndroidManifest.xml --java gen compiled.zip || exit /b 1

echo [4/8] javac
"%JDK%\bin\javac.exe" -encoding UTF-8 -source 8 -target 8 -bootclasspath "%JAR%" -classpath "%JAR%" -nowarn -d classes src\com\ironcurtain\game\MainActivity.java || exit /b 1

echo [5/8] d8
pushd "%BT%"
call d8.bat --lib "%JAR%" --min-api 19 --release --output "%~dp0dex" "%~dp0classes\com\ironcurtain\game\MainActivity.class"
set D8RC=%ERRORLEVEL%
popd
if not "%D8RC%"=="0" exit /b 1

if not exist "%~dp0dex\classes.dex" (
  echo d8 produced no classes.dex
  exit /b 1
)
exit /b 0
