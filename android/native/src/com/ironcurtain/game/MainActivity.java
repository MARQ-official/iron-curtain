package com.ironcurtain.game;

import android.app.Activity;
import android.content.DialogInterface;
import android.graphics.Color;
import android.os.Bundle;
import android.view.View;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.WebView;
import android.widget.Toast;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;

/** Native board (GameView) + hidden WebView used only as the rules engine. */
public class MainActivity extends Activity implements Thread.UncaughtExceptionHandler {

    private GameView gameView;
    private WebView engine;

    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        Thread.setDefaultUncaughtExceptionHandler(this);
        try {
            requestWindowFeature(Window.FEATURE_NO_TITLE);
            getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            getWindow().setFlags(WindowManager.LayoutParams.FLAG_FULLSCREEN,
                    WindowManager.LayoutParams.FLAG_FULLSCREEN);
        } catch (Throwable ignored) {
        }
        try {
            setRequestedOrientation(android.content.pm.ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE);
        } catch (Throwable ignored) {
        }
        cutout();
        hideUi();

        gameView = new GameView(this);
        setContentView(gameView);

        try {
            engine = new WebView(getApplicationContext());
            engine.getSettings().setJavaScriptEnabled(true);
            engine.getSettings().setAllowFileAccess(true);
            engine.getSettings().setDomStorageEnabled(true);
            engine.addJavascriptInterface(new Bridge(this), "AndroidBridge");
            engine.loadDataWithBaseURL("file:///android_asset/", "<html></html>", "text/html", "utf-8", null);
            engine.postDelayed(new Runnable() {
                @Override
                public void run() {
                    injectEngine();
                }
            }, 500);
        } catch (Throwable t) {
            engine = null;
            gameView.enableSimplifiedMode();
        }
    }

    private void injectEngine() {
        try {
            String js = readAsset("engine.js") + "\n" + readAsset("ai.js") + "\n" + readAsset("bridge.js");
            engine.evaluateJavascript(js, null);
            engine.postDelayed(new Runnable() {
                @Override
                public void run() {
                    gameView.onEngineReady();
                }
            }, 250);
        } catch (Throwable t) {
            gameView.enableSimplifiedMode();
        }
    }

    private String readAsset(String name) {
        try {
            InputStream in = getAssets().open(name);
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buf = new byte[8192];
            int n;
            while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
            in.close();
            return out.toString("UTF-8");
        } catch (Throwable t) {
            return "";
        }
    }

    void callEngine(final String callJs) {
        if (engine == null) return;
        runOnUiThread(new Runnable() {
            @Override
            public void run() {
                try {
                    engine.evaluateJavascript(callJs, null);
                } catch (Throwable ignored) {
                }
            }
        });
    }

    /** Called from Bridge on the UI thread with whatever the engine reports. */
    public void onEngineMessage(String kind, String payload) {
        if (gameView == null) return;
        if ("ready".equals(kind)) {
            gameView.onEngineReady();
        } else if ("snapshot".equals(kind)) {
            gameView.onSnapshot(payload);
        } else if ("toast".equals(kind)) {
            try {
                Toast.makeText(this, payload, Toast.LENGTH_SHORT).show();
            } catch (Throwable ignored) {
            }
        }
    }

    /** Runs a command inside the engine, e.g. "G.play(0,'c1',1)". */
    void engineEval(String expr) {
        callEngine("try{" + expr + "}catch(e){Bridge.javaCall('toast', 'ERR '+e)}");
    }

    private void cutout() {
        try {
            if (android.os.Build.VERSION.SDK_INT >= 28) {
                WindowManager.LayoutParams lp = getWindow().getAttributes();
                lp.layoutInDisplayCutoutMode =
                        WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
                getWindow().setAttributes(lp);
            }
        } catch (Throwable ignored) {
        }
    }

    private void hideUi() {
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
    public void onWindowFocusChanged(boolean has) {
        super.onWindowFocusChanged(has);
        if (has) hideUi();
    }

    @Override
    public void onBackPressed() {
        if (gameView != null && gameView.handleBack()) return;
        try {
            new android.app.AlertDialog.Builder(this)
                    .setMessage("Exit game?")
                    .setPositiveButton("OK", new DialogInterface.OnClickListener() {
                        @Override
                        public void onClick(DialogInterface d, int w) {
                            finish();
                        }
                    })
                    .setNegativeButton("Cancel", null)
                    .show();
        } catch (Throwable ignored) {
        }
    }

    @Override
    public void uncaughtException(Thread thread, Throwable ex) {
        try {
            Toast.makeText(this, "Error: " + ex.getClass().getSimpleName(), Toast.LENGTH_LONG).show();
        } catch (Throwable ignored) {
        }
    }

    @Override
    protected void onDestroy() {
        try {
            if (engine != null) engine.destroy();
        } catch (Throwable ignored) {
        }
        super.onDestroy();
    }
}
