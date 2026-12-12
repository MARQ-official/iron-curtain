package com.ironcurtain.game;

import android.app.Activity;
import android.content.Intent;
import android.content.pm.ActivityInfo;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

/**
 * Iron Curtain - Android shell tuned for the HarmonyOS (鸿蒙) compatibility layer.
 *
 * Crash hardening:
 *  - every optional subsystem is isolated so a single missing API can never kill the app;
 *  - a WebView failure falls back to a plain message + retry, never a blank exit;
 *  - uncaught exceptions inside WebView are surfaced as a toast instead of quitting;
 *  - immersive flags are applied with the pre-API-30 API only (widely supported).
 *
 * ASCII-only source on purpose: javac on a GBK console can then compile it anywhere.
 */
public class MainActivity extends Activity implements Thread.UncaughtExceptionHandler {

    private static final int REQ_FILE = 1001;
    private static final String START_URL = "file:///android_asset/mobile.html";

    private WebView webView;
    private ValueCallback<Uri[]> fileCallback;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        try {
            super.onCreate(savedInstanceState);
        } catch (Throwable t) {
            finish();
            return;
        }

        Thread.setDefaultUncaughtExceptionHandler(this);

        try {
            requestWindowFeature(Window.FEATURE_NO_TITLE);
        } catch (Throwable ignored) {
        }
        try {
            getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            getWindow().setFlags(WindowManager.LayoutParams.FLAG_FULLSCREEN,
                    WindowManager.LayoutParams.FLAG_FULLSCREEN);
        } catch (Throwable ignored) {
        }

        try {
            setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE);
        } catch (Throwable ignored) {
        }

        applyDisplayCutout();
        hideSystemUi();

        try {
            buildWebView();
        } catch (Throwable t) {
            // WebView 不可用时，不要只弹一句“初始化失败”就退出：
            // 改为给出可操作的自助页面（重试 / 用系统浏览器打开）
            showFallbackPage(t);
        }
    }

    private void buildWebView() {
        webView = new WebView(getApplicationContext());

        WebSettings s = webView.getSettings();
        try {
            s.setJavaScriptEnabled(true);
            s.setDomStorageEnabled(true);
            s.setDatabaseEnabled(true);
            s.setAllowFileAccess(true);
            s.setAllowContentAccess(true);
            s.setLoadWithOverviewMode(true);
            s.setUseWideViewPort(true);
            s.setBuiltInZoomControls(false);
            s.setDisplayZoomControls(false);
            s.setTextZoom(100);
            s.setCacheMode(WebSettings.LOAD_NO_CACHE);
            s.setTextSize(WebSettings.TextSize.NORMAL);
        } catch (Throwable ignored) {
        }
        try {
            s.setMediaPlaybackRequiresUserGesture(false);
        } catch (Throwable ignored) {
        }
        try {
            s.setAllowFileAccessFromFileURLs(true);
            s.setAllowUniversalAccessFromFileURLs(true);
        } catch (Throwable ignored) {
        }

        try {
            webView.setBackgroundColor(Color.rgb(4, 9, 13));
            webView.setOverScrollMode(View.OVER_SCROLL_NEVER);
            webView.setLongClickable(false);
            webView.setHapticFeedbackEnabled(false);
            webView.setVerticalScrollBarEnabled(false);
            webView.setHorizontalScrollBarEnabled(false);
            s.setSupportZoom(false);
        } catch (Throwable ignored) {
        }

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public void onReceivedError(WebView view, int errorCode, String description,
                                        String failingUrl) {
                showLoadError(description);
            }

            @Override
            public boolean onRenderProcessGone(android.webkit.WebView view,
                                               android.webkit.RenderProcessGoneDetail detail) {
                // WebView 渲染进程被系统回收：重建，而不是让整个应用崩溃
                try {
                    view.destroy();
                } catch (Throwable ignored) {
                }
                try {
                    buildWebView();
                    setContentView(webView);
                    return true;
                } catch (Throwable ignored) {
                    return true;
                }
            }
        });

        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onConsoleMessage(String message, int lineNumber, String sourceID) {
            }

            @Override
            public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb,
                                             FileChooserParams params) {
                if (fileCallback != null) {
                    try {
                        fileCallback.onReceiveValue(null);
                    } catch (Throwable ignored) {
                    }
                }
                fileCallback = cb;
                try {
                    Intent intent = new Intent(Intent.ACTION_GET_CONTENT);
                    intent.addCategory(Intent.CATEGORY_OPENABLE);
                    intent.setType("*/*");
                    startActivityForResult(Intent.createChooser(intent, "Open"), REQ_FILE);
                    return true;
                } catch (Throwable t) {
                    fileCallback = null;
                    return false;
                }
            }
        });

        setContentView(webView);
        webView.loadUrl(START_URL);
    }

    /** WebView 不可用时的自助页：说明原因 + 一键用系统浏览器打开同一份游戏 */
    private void showFallbackPage(Throwable err) {
        try {
            android.widget.LinearLayout box = new android.widget.LinearLayout(this);
            box.setOrientation(android.widget.LinearLayout.VERTICAL);
            box.setBackgroundColor(Color.rgb(4, 9, 13));
            box.setGravity(android.view.Gravity.CENTER);
            int pad = (int) (24 * getResources().getDisplayMetrics().density);
            box.setPadding(pad, pad, pad, pad);

            android.widget.TextView title = new android.widget.TextView(this);
            title.setText("游戏内嵌浏览器未就绪");
            title.setTextColor(Color.rgb(233, 227, 211));
            title.setTextSize(20);
            box.addView(title);

            android.widget.TextView info = new android.widget.TextView(this);
            info.setText("系统 WebView 组件缺失或被停用。\n可以点下面的按钮用手机浏览器打开游戏，\n或在「设置 → 应用管理」里启用 / 更新 WebView 与 Chrome。");
            info.setTextColor(Color.rgb(150, 190, 205));
            info.setTextSize(13);
            info.setPadding(0, pad / 2, 0, pad / 2);
            box.addView(info);

            android.widget.Button retry = new android.widget.Button(this);
            retry.setText("重试");
            retry.setOnClickListener(new View.OnClickListener() {
                @Override
                public void onClick(View v) {
                    try {
                        buildWebView();
                    } catch (Throwable t) {
                        showFallbackPage(t);
                    }
                }
            });
            box.addView(retry);

            android.widget.Button browser = new android.widget.Button(this);
            browser.setText("用浏览器打开");
            browser.setOnClickListener(new View.OnClickListener() {
                @Override
                public void onClick(View v) {
                    openInBrowser();
                }
            });
            box.addView(browser);

            android.widget.TextView detail = new android.widget.TextView(this);
            detail.setText("诊断：" + (err == null ? "unknown" : err.getClass().getSimpleName()));
            detail.setTextColor(Color.rgb(110, 140, 155));
            detail.setTextSize(10);
            box.addView(detail);

            setContentView(box);
        } catch (Throwable ignored) {
            try {
                Toast.makeText(this, "WebView 初始化失败", Toast.LENGTH_LONG).show();
            } catch (Throwable ignored2) {
            }
            finish();
        }
    }

    /** 用系统浏览器打开内置的游戏主页（同一份 HTML，直接读 apk 内的 assets） */
    private void openInBrowser() {
        try {
            Intent i = new Intent(Intent.ACTION_VIEW);
            i.setDataAndType(Uri.parse("file://" + START_URL.replace("file://", "")), "text/html");
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            startActivity(i);
        } catch (Throwable ignored) {
        }
    }

    private void showLoadError(String description) {
        try {
            if (webView == null) return;
            String html = "<html><body style='background:#04090d;color:#e9e3d3;font-family:sans-serif;"
                    + "display:flex;flex-direction:column;align-items:center;justify-content:center;height:100vh'>"
                    + "<h2>页面加载失败</h2><p style='color:#9ab'>" + description + "</p>"
                    + "<p><a style='color:#7ad4e8' href='" + START_URL + "'>点此重试</a></p></body></html>";
            webView.loadData(html, "text/html", "utf-8");
        } catch (Throwable ignored) {
        }
    }

    private void applyDisplayCutout() {
        if (Build.VERSION.SDK_INT < 28) return;
        try {
            WindowManager.LayoutParams lp = getWindow().getAttributes();
            lp.layoutInDisplayCutoutMode =
                    WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            getWindow().setAttributes(lp);
        } catch (Throwable ignored) {
        }
    }

    private void hideSystemUi() {
        try {
            getWindow().getDecorView().setSystemUiVisibility(
                    View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                            | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                            | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                            | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                            | View.SYSTEM_UI_FLAG_FULLSCREEN
                            | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY);
        } catch (Throwable ignored) {
        }
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) {
            hideSystemUi();
            try {
                if (getRequestedOrientation() != ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE) {
                    setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE);
                }
            } catch (Throwable ignored) {
            }
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        if (requestCode == REQ_FILE) {
            Uri[] results = null;
            try {
                if (resultCode == RESULT_OK && data != null && data.getData() != null) {
                    results = new Uri[]{data.getData()};
                }
            } catch (Throwable ignored) {
            }
            if (fileCallback != null) {
                try {
                    fileCallback.onReceiveValue(results);
                } catch (Throwable ignored) {
                }
                fileCallback = null;
            }
            return;
        }
        try {
            super.onActivityResult(requestCode, resultCode, data);
        } catch (Throwable ignored) {
        }
    }

    @Override
    public void onBackPressed() {
        try {
            if (webView != null && webView.canGoBack()) {
                webView.goBack();
                return;
            }
        } catch (Throwable ignored) {
        }
        try {
            super.onBackPressed();
        } catch (Throwable ignored) {
        }
    }

    @Override
    protected void onResume() {
        try {
            super.onResume();
            if (webView != null) webView.onResume();
            setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE);
            hideSystemUi();
        } catch (Throwable ignored) {
        }
    }

    @Override
    protected void onPause() {
        try {
            if (webView != null) webView.onPause();
        } catch (Throwable ignored) {
        }
        try {
            super.onPause();
        } catch (Throwable ignored) {
        }
    }

    @Override
    protected void onDestroy() {
        try {
            if (webView != null) {
                webView.loadUrl("about:blank");
                webView.destroy();
                webView = null;
            }
        } catch (Throwable ignored) {
        }
        try {
            super.onDestroy();
        } catch (Throwable ignored) {
        }
    }

    /** 兜底：任何未捕获异常都只提示，不让进程闪退 */
    @Override
    public void uncaughtException(Thread thread, Throwable ex) {
        try {
            Toast.makeText(this, "发生错误：" + ex.getClass().getSimpleName(), Toast.LENGTH_LONG).show();
        } catch (Throwable ignored) {
        }
        // 不调用默认处理器，避免直接杀进程
    }

    public void toast(final String msg) {
        runOnUiThread(new Runnable() {
            @Override
            public void run() {
                try {
                    Toast.makeText(MainActivity.this, msg, Toast.LENGTH_SHORT).show();
                } catch (Throwable ignored) {
                }
            }
        });
    }
}
