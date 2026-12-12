# 铁幕博弈 · 安卓 APK 构建（无需 Gradle）
# 兼容 Android 4.4+ 与 HarmonyOS（鸿蒙）的安卓兼容层
#
# 用法：powershell -ExecutionPolicy Bypass -File build.ps1
#
# 流程：aapt2 compile → aapt2 link → javac → d8 → 打包 assets → zipalign → apksigner
# 签名：使用本目录的 ironcurtain.keystore（发布用自制证书，v1+v2 双签名）

$ErrorActionPreference = 'Continue'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$ws = 'C:\Users\HP\Documents\deepseek-harness\default-workspace'
$BT = Join-Path $ws 'android_build\build-tools\android-14'
$JAR = Join-Path $ws 'android_build\platform\android-34-ext12\android.jar'
$JDK = Join-Path $ws 'android_build\jdk\jdk-17.0.21.1+2'
$KS = Join-Path $here 'ironcurtain.keystore'
$KSPASS = 'ironcurtain2024'
$jarpath = Join-Path $BT 'lib\apksigner.jar'
# 允许通过环境变量指定 node；默认使用 DSH 运行时的 node
$nodeExe = $env:NODE_EXE
if (-not $nodeExe) { $nodeExe = 'C:\Users\HP\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe' }

$env:JAVA_HOME = $JDK
$env:PATH = "$JDK\bin;$env:PATH"
Set-Location $here

$out = Join-Path $here 'IronCurtain.apk'
foreach ($n in @('compiled.zip', 'unsigned.apk', 'packed.apk', 'aligned.apk', 'IronCurtain.apk')) {
  Remove-Item (Join-Path $here $n) -Force -ErrorAction SilentlyContinue
}
Remove-Item (Join-Path $here 'classes'), (Join-Path $here 'dex'), (Join-Path $here 'gen') -Recurse -Force -ErrorAction SilentlyContinue
New-Item -ItemType Directory -Force -Path (Join-Path $here 'classes'), (Join-Path $here 'dex'), (Join-Path $here 'gen') | Out-Null

# 1) 资源编译
& "$BT\aapt2.exe" compile --dir res -o compiled.zip
if ($LASTEXITCODE -ne 0) { throw 'aapt2 compile failed' }

# 2) 资源 + 清单链接
& "$BT\aapt2.exe" link -o unsigned.apk -I $JAR --manifest AndroidManifest.xml --java gen compiled.zip
if ($LASTEXITCODE -ne 0) { throw 'aapt2 link failed' }

# 3) Java 编译（java 8 字节码，兼容老系统）
& "$JDK\bin\javac.exe" -encoding UTF-8 -source 8 -target 8 -bootclasspath $JAR -classpath $JAR -nowarn -d classes src\com\ironcurtain\game\MainActivity.java
if ($LASTEXITCODE -ne 0) { throw 'javac failed' }

# 4) dex（min-api 19，覆盖 Android 4.4 到最新鸿蒙兼容层）
& "$BT\d8.bat" --lib $JAR --min-api 19 --release --output (Join-Path $here 'dex') classes\com\ironcurtain\game\MainActivity.class
if ($LASTEXITCODE -ne 0) { throw 'd8 failed' }

# 5) 打包：用 node 复制原条目并追加 classes.dex 与 assets（CRC 正确，兼容 apksigner 校验）
& $nodeExe (Join-Path $here 'pack_apk.js') (Join-Path $here 'unsigned.apk') (Join-Path $here 'dex\classes.dex') (Join-Path $here 'assets') (Join-Path $here 'packed.apk')
if ($LASTEXITCODE -ne 0) { throw 'pack_apk failed' }

# 6) 对齐
& "$BT\zipalign.exe" -f 4 packed.apk aligned.apk
if ($LASTEXITCODE -ne 0) { throw 'zipalign failed' }

# 7) 签名：v1 + v2（老系统只认 v1，新系统认 v2，鸿蒙两者都兼容）
$ksArg = '--ks=' + $KS
$ksPassArg = '--ks-pass=pass:' + $KSPASS
$keyPassArg = '--key-pass=pass:' + $KSPASS
$signArgs = @('-jar', $jarpath, 'sign', $ksArg, $ksPassArg, $keyPassArg,
  '--min-sdk-version', '19', '--v1-signing-enabled', 'true', '--v2-signing-enabled', 'true',
  '--out', 'IronCurtain.apk', 'aligned.apk')
& "$JDK\bin\java.exe" $signArgs
if ($LASTEXITCODE -ne 0) { throw 'sign failed' }

# 8) 校验
& "$JDK\bin\java.exe" -jar $jarpath verify --min-sdk-version 19 --print-certs IronCurtain.apk
if ($LASTEXITCODE -ne 0) { throw 'verify failed' }

Get-ChildItem $out | Select-Object Name, Length, LastWriteTime
