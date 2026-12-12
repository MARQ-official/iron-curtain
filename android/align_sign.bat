@echo off
rem Pack assets, align and sign the APK. Called by build.bat.
setlocal
set WS=C:\Users\HP\Documents\deepseek-harness\default-workspace
set BT=%WS%\android_build\build-tools\android-14
set JDK=%WS%\android_build\jdk\jdk-17.0.21.1+2
set NODE=C:\Users\HP\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe
set APKSIGNER=%BT%\lib\apksigner.jar

echo [6/8] pack
"%NODE%" pack_apk.js unsigned.apk dex\classes.dex assets packed.apk || exit /b 1

echo [7/8] zipalign
"%BT%\zipalign.exe" -f 4 packed.apk aligned.apk || exit /b 1

echo [8/8] sign + verify
"%JDK%\bin\java.exe" -jar "%APKSIGNER%" sign --ks=ironcurtain.keystore --ks-pass=pass:ironcurtain2024 --key-pass=pass:ironcurtain2024 --min-sdk-version 19 --v1-signing-enabled true --v2-signing-enabled true --out IronCurtain.apk aligned.apk || exit /b 1
"%JDK%\bin\java.exe" -jar "%APKSIGNER%" verify --min-sdk-version 19 IronCurtain.apk || exit /b 1
exit /b 0
