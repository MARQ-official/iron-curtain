# -*- coding: utf-8 -*-
"""构建「秒开版」APK：纯原生界面 + 剧本内嵌资源，不依赖系统 WebView。

为什么做这个：鸿蒙/部分国产 ROM 会停用或剥离系统 WebView 组件，
嵌套网页的应用就会报「WebView 初始化失败」而无法进入游戏。
这里用 Android 原生控件 + Canvas/View 重画同一套牌桌，彻底绕开 WebView。

产物：
  android/native/ ... 源码
  android/IronCurtainNative.apk
"""
import os
import shutil
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WS = r'C:\Users\HP\Documents\deepseek-harness\default-workspace'
BT = os.path.join(WS, r'android_build\build-tools\android-14')
JAR = os.path.join(WS, r'android_build\platform\android-34-ext12\android.jar')
JDK = os.path.join(WS, r'android_build\jdk\jdk-17.0.21.1+2')
NODE = r'C:\Users\HP\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe'

NATIVE = os.path.join(ROOT, 'android', 'native')
RES = os.path.join(NATIVE, 'res')
ASSETS = os.path.join(NATIVE, 'assets')
SRC = os.path.join(NATIVE, 'src', 'com', 'ironcurtain', 'game')

for d in (RES, ASSETS, SRC):
    os.makedirs(d, exist_ok=True)

# ---------- manifest ----------
manifest = '''<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android"
    package="com.ironcurtain.nativegame"
    android:versionCode="1"
    android:versionName="2.0">

    <uses-sdk android:minSdkVersion="19" android:targetSdkVersion="29" />
    <uses-feature android:name="android.hardware.touchscreen" android:required="false" />

    <application
        android:label="@string/app_name"
        android:icon="@drawable/icon"
        android:roundIcon="@drawable/icon"
        android:allowBackup="true"
        android:hardwareAccelerated="true"
        android:theme="@android:style/Theme.NoTitleBar.Fullscreen">
        <activity
            android:name=".MainActivity"
            android:exported="true"
            android:label="@string/app_name"
            android:configChanges="orientation|screenSize|keyboardHidden|screenLayout|smallestScreenSize|uiMode|density|fontScale"
            android:screenOrientation="sensorLandscape">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>
    </application>
</manifest>
'''
open(os.path.join(NATIVE, 'AndroidManifest.xml'), 'w', encoding='utf-8').write(manifest)

# ---------- strings / icon ----------
os.makedirs(os.path.join(RES, 'values'), exist_ok=True)
os.makedirs(os.path.join(RES, 'drawable'), exist_ok=True)
open(os.path.join(RES, 'values', 'strings.xml'), 'w', encoding='utf-8').write(
    '<resources><string name="app_name">铁幕博弈</string></resources>')
shutil.copyfile(os.path.join(ROOT, 'android', 'res', 'drawable', 'icon.png'),
                os.path.join(RES, 'drawable', 'icon.png'))

# ---------- assets：规则引擎 + AI + 卡图 ----------
for name in ('engine.js', 'ai.js'):
    shutil.copyfile(os.path.join(ROOT, name), os.path.join(ASSETS, name))
os.makedirs(os.path.join(ASSETS, 'img'), exist_ok=True)
for name in ('art_kill.jpg', 'art_opinion.jpg', 'art_war.jpg', 'card_back.jpg', 'table_map.jpg'):
    shutil.copyfile(os.path.join(ROOT, 'assets', name), os.path.join(ASSETS, 'img', name))

print('prepared native android project at', NATIVE)
