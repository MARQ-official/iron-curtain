package com.ironcurtain.game;

import android.webkit.JavascriptInterface;

/** JS -> Java bridge used by bridge.js inside the hidden engine WebView. */
public class Bridge {

    private final MainActivity act;

    Bridge(MainActivity act) {
        this.act = act;
    }

    @JavascriptInterface
    public void ready() {
        act.runOnUiThread(new Runnable() {
            @Override
            public void run() {
                act.onEngineMessage("ready", "");
            }
        });
    }

    @JavascriptInterface
    public void post(String kind, String payload) {
        final String k = kind == null ? "" : kind;
        final String p = payload == null ? "" : payload;
        act.runOnUiThread(new Runnable() {
            @Override
            public void run() {
                act.onEngineMessage(k, p);
            }
        });
    }
}
