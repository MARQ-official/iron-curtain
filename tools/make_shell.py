# -*- coding: utf-8 -*-
"""一键构建「与参考 APK 同构」的网页壳安装包。

参考样本：三国人物卡（sanguo_cards）能在鸿蒙上正常安装、启动，
它和最早期那版能装上的铁幕博弈外壳完全同构：
  - minSdk 21 / targetSdk 34
  - Activity 直接 new WebView，横屏 sensor，configChanges 只写 0x5a0
  - 所有逻辑打包成单个 assets/index.html
  - v1+v2+v3 签名

脚本会：
  1. 把网页版（电脑版 + 手机版 + 卡图）压成单文件 index.html
  2. 用同样的外壳生成 APK（包名沿用 com.ironcurtain.game，可覆盖安装）
"""
import base64
import io
import os
import shutil
import subprocess

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WS = r'C:\Users\HP\Documents\deepseek-harness\default-workspace'
BT = os.path.join(WS, r'android_build\build-tools\android-14')
JAR = os.path.join(WS, r'android_build\platform\android-34-ext12\android.jar')
JDK = os.path.join(WS, r'android_build\jdk\jdk-17.0.21.1+2')
PKG = os.path.join(ROOT, 'android', 'shell')


def build_single_html():
    mobile = open(os.path.join(ROOT, 'mobile.html'), encoding='utf-8').read()
    css_layout = open(os.path.join(ROOT, 'mobile-layout.css'), encoding='utf-8').read()
    css_main = open(os.path.join(ROOT, 'style.css'), encoding='utf-8').read()
    js = [open(os.path.join(ROOT, n), encoding='utf-8').read()
          for n in ('engine.js', 'ai.js', 'art.js', 'ui.js')]

    # 卡图转 data URI，保证单文件离线可用
    def data_uri(rel):
        p = os.path.join(ROOT, rel)
        with open(p, 'rb') as f:
            return 'data:image/jpeg;base64,' + base64.b64encode(f.read()).decode('ascii')

    img_map = {
        'assets/art_war.jpg': data_uri('assets/art_war.jpg'),
        'assets/art_kill.jpg': data_uri('assets/art_kill.jpg'),
        'assets/art_opinion.jpg': data_uri('assets/art_opinion.jpg'),
        'assets/card_back.jpg': data_uri('assets/card_back.jpg'),
        'assets/table_map.jpg': data_uri('assets/table_map.jpg'),
    }

    for key, uri in img_map.items():
        css_main = css_main.replace('url("%s")' % key, 'url("%s")' % uri)
    js[2] = js[2].replace('"assets/art_war.jpg"', '"%s"' % img_map['assets/art_war.jpg'])
    js[2] = js[2].replace("'assets/art_war.jpg'", "'%s'" % img_map['assets/art_war.jpg'])
    js[2] = js[2].replace('"assets/art_kill.jpg"', '"%s"' % img_map['assets/art_kill.jpg'])
    js[2] = js[2].replace("'assets/art_kill.jpg'", "'%s'" % img_map['assets/art_kill.jpg'])
    js[2] = js[2].replace('"assets/art_opinion.jpg"', '"%s"' % img_map['assets/art_opinion.jpg'])
    js[2] = js[2].replace("'assets/art_opinion.jpg'", "'%s'" % img_map['assets/art_opinion.jpg'])

    # 去掉外链，内联
    html = mobile
    html = html.replace('<link rel="stylesheet" href="style.css">', '<style>\n%s\n</style>' % css_main)
    html = html.replace('<link rel="stylesheet" href="mobile-layout.css">', '<style>\n%s\n</style>' % css_layout)
    html = html.replace('<script src="engine.js"></script>', '<script>\n%s\n</script>' % js[0])
    html = html.replace('<script src="ai.js"></script>', '<script>\n%s\n</script>' % js[1])
    html = html.replace('<script src="art.js"></script>', '<script>\n%s\n</script>' % js[2])
    html = html.replace('<script src="ui.js"></script>', '<script>\n%s\n</script>' % js[3])
    return html


def main():
    os.makedirs(os.path.join(PKG, 'assets'), exist_ok=True)
    os.makedirs(os.path.join(PKG, 'res', 'values'), exist_ok=True)
    os.makedirs(os.path.join(PKG, 'res', 'drawable'), exist_ok=True)
    os.makedirs(os.path.join(PKG, 'src', 'com', 'ironcurtain', 'game'), exist_ok=True)

    html = build_single_html()
    open(os.path.join(PKG, 'assets', 'index.html'), 'w', encoding='utf-8').write(html)
    shutil.copyfile(os.path.join(ROOT, 'android', 'res', 'drawable', 'icon.png'),
                    os.path.join(PKG, 'res', 'drawable', 'icon.png'))
    open(os.path.join(PKG, 'res', 'values', 'strings.xml'), 'w', encoding='utf-8').write(
        '<resources><string name="app_name">铁幕博弈</string></resources>')

    manifest = '''<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android"
    package="com.ironcurtain.game"
    android:versionCode="10"
    android:versionName="2.1">

    <uses-sdk android:minSdkVersion="21" android:targetSdkVersion="34" />
    <uses-permission android:name="android.permission.INTERNET" />

    <application
        android:theme="@android:style/Theme.NoTitleBar.Fullscreen"
        android:label="@string/app_name"
        android:icon="@drawable/icon"
        android:allowBackup="true"
        android:hardwareAccelerated="true"
        android:usesCleartextTraffic="true">

        <activity
            android:name=".MainActivity"
            android:exported="true"
            android:screenOrientation="sensorLandscape"
            android:configChanges="orientation|screenSize|keyboardHidden">

            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>
    </application>
</manifest>
'''
    open(os.path.join(PKG, 'AndroidManifest.xml'), 'w', encoding='utf-8').write(manifest)

    java = '''package com.ironcurtain.game;

import android.app.Activity;
import android.graphics.Color;
import android.os.Bundle;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.CookieManager;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

public class MainActivity extends Activity {
    private WebView webView;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        requestWindowFeature(Window.FEATURE_NO_TITLE);
        getWindow().setFlags(WindowManager.LayoutParams.FLAG_FULLSCREEN,
                WindowManager.LayoutParams.FLAG_FULLSCREEN);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);

        webView = new WebView(this);
        WebSettings s = webView.getSettings();
        s.setJavaScriptEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(true);
        s.setAllowContentAccess(true);
        s.setLoadWithOverviewMode(true);
        s.setUseWideViewPort(true);
        s.setBuiltInZoomControls(false);
        s.setDisplayZoomControls(false);
        s.setTextZoom(100);
        try {
            CookieManager.getInstance().setAcceptFileSchemeCookies(true);
        } catch (Throwable ignored) {
        }

        webView.setWebViewClient(new WebViewClient());
        webView.setBackgroundColor(Color.rgb(4, 9, 13));
        setContentView(webView);
        webView.loadUrl("file:///android_asset/index.html");
    }

    @Override
    public void onBackPressed() {
        if (webView != null && webView.canGoBack()) {
            webView.goBack();
        } else {
            super.onBackPressed();
        }
    }
}
'''
    open(os.path.join(PKG, 'src', 'com', 'ironcurtain', 'game', 'MainActivity.java'),
         'w', encoding='utf-8').write(java)
    print('shell project ready:', PKG, 'html KB=', round(len(html) / 1024))


if __name__ == '__main__':
    main()
