package com.ironcurtain.game;

import android.app.Activity;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.Rect;
import android.graphics.RectF;
import android.graphics.Typeface;
import android.graphics.drawable.BitmapDrawable;
import android.util.SparseArray;
import android.view.MotionEvent;
import android.view.View;
import android.webkit.JavascriptInterface;
import android.widget.Toast;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.InputStream;
import java.util.ArrayList;
import java.util.List;

/**
 * Native rendering of the Iron Curtain board.
 * Talks to the hidden WebView engine through AndroidBridge.
 */
public class GameView extends View {

    private final Activity act;

    // ------------------------------------------------------------------ layout
    private float S = 1f;
    private int W, H;
    private final List<Hit> hits = new ArrayList<Hit>();

    // ------------------------------------------------------------------ state
    private boolean engineReady = false;
    private boolean simplified = false;
    private String toast = "";
    private long toastUntil = 0;

    private int turn = 1, round = 1, current = 0;
    private boolean over = false;
    private int winner = -1;
    private String phase = "play";
    private String pending = "";
    private final List<CardModel> hand = new ArrayList<CardModel>();
    private final List<PlayerModel> players = new ArrayList<PlayerModel>();
    private final List<String> log = new ArrayList<String>();
    private String selUid = null;    // card waiting for a target
    private String giveUid = null;   // jiaoyi hand-off

    // ------------------------------------------------------------------ paints
    private final Paint bg = new Paint();
    private final Paint panel = new Paint();
    private final Paint panelEdge = new Paint();
    private final Paint text = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint textDim = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint title = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint accent = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint red = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint fill = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint img = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final SparseArray<Bitmap> bmp = new SparseArray<Bitmap>();

    private final int C_BG = Color.rgb(5, 12, 18);
    private final int C_INK = Color.rgb(233, 227, 211);
    private final int C_DIM = Color.rgb(150, 180, 195);
    private final int C_CYAN = Color.rgb(122, 212, 232);
    private final int C_BONE = Color.rgb(230, 221, 200);
    private final int C_RED = Color.rgb(200, 80, 60);
    private final int C_GOLD = Color.rgb(207, 174, 98);
    private final int C_OK = Color.rgb(116, 195, 140);

    private static class Hit {
        int x, y, w, h;
        String act;
        Object arg;
        Hit(int x, int y, int w, int h, String act, Object arg) {
            this.x = x; this.y = y; this.w = w; this.h = h; this.act = act; this.arg = arg;
        }
    }

    private static class CardModel {
        String uid = "", type = "", name = "", cat = "", desc = "";
    }

    private static class PlayerModel {
        int seat, power, hand, hp, maxHp, sup, maxSup;
        boolean human, alive, martial, silenced;
        String name = "", charName = "", country = "", status = "", bench = "";
        Integer ally = null;
        List<SkillModel> skills = new ArrayList<SkillModel>();
    }

    private static class SkillModel {
        String id = "", name = "", kind = "", desc = "";
    }

    public GameView(Activity a) {
        super(a);
        this.act = a;
        setBackgroundColor(Color.BLACK);
        bg.setColor(C_BG);
        panel.setColor(Color.rgb(12, 24, 34));
        panelEdge.setColor(Color.rgb(40, 82, 100));
        panelEdge.setStyle(Paint.Style.STROKE);
        text.setColor(C_INK);
        textDim.setColor(C_DIM);
        text.setTypeface(Typeface.DEFAULT);
        accent.setColor(C_CYAN);
        red.setColor(C_RED);
        img.setFilterBitmap(true);
        title.setColor(C_INK);
        title.setFakeBoldText(true);
        title.setTypeface(Typeface.create(Typeface.SERIF, Typeface.BOLD));
        setFocusable(true);
    }

    // ================================================================== engine
    void onEngineReady() {
        engineReady = true;
        toast("引擎就绪");
        invalidate();
    }

    void enableSimplifiedMode() {
        simplified = true;
        toast("规则引擎不可用：已切换为文字模式");
        invalidate();
    }

    @JavascriptInterface
    public void toast(String s) {
        this.toast = s;
        this.toastUntil = System.currentTimeMillis() + 2400;
        act.runOnUiThread(new Runnable() {
            @Override
            public void run() {
                invalidate();
            }
        });
    }

    void onSnapshot(String json) {
        try {
            JSONObject o = new JSONObject(json);
            turn = o.optInt("turn", 1);
            round = o.optInt("round", 1);
            current = o.optInt("current", 0);
            over = o.optBoolean("over", false);
            winner = o.optInt("winner", -1);
            phase = o.optString("phase", "play");
            pending = o.optString("pending", "");

            players.clear();
            JSONArray pa = o.optJSONArray("players");
            for (int i = 0; pa != null && i < pa.length(); i++) {
                JSONObject p = pa.getJSONObject(i);
                PlayerModel m = new PlayerModel();
                m.seat = p.optInt("seat", i);
                m.name = p.optString("name", "");
                m.human = p.optBoolean("human", false);
                m.alive = p.optBoolean("alive", true);
                m.power = p.optInt("power", 0);
                m.hand = p.optInt("hand", 0);
                m.charName = p.optString("charName", "");
                m.country = p.optString("country", "");
                m.hp = p.optInt("hp", 0);
                m.maxHp = Math.max(1, p.optInt("maxHp", 1));
                m.sup = p.optInt("sup", 0);
                m.maxSup = Math.max(1, p.optInt("maxSup", 1));
                m.status = p.optString("status", "active");
                m.bench = p.optString("bench", "none");
                m.martial = p.optBoolean("martial", false);
                m.silenced = p.optBoolean("silenced", false);
                if (!p.isNull("ally")) m.ally = p.optInt("ally", -1);
                JSONArray sk = p.optJSONArray("skills");
                for (int j = 0; sk != null && j < sk.length(); j++) {
                    JSONObject s = sk.getJSONObject(j);
                    SkillModel sm = new SkillModel();
                    sm.id = s.optString("id", "");
                    sm.name = s.optString("name", "");
                    sm.kind = s.optString("kind", "");
                    sm.desc = s.optString("desc", "");
                    m.skills.add(sm);
                }
                players.add(m);
            }

            hand.clear();
            JSONArray ha = o.optJSONArray("hand");
            for (int i = 0; ha != null && i < ha.length(); i++) {
                JSONObject c = ha.getJSONObject(i);
                CardModel cm = new CardModel();
                cm.uid = c.optString("uid", "");
                cm.type = c.optString("type", "");
                cm.name = c.optString("name", "");
                cm.cat = c.optString("cat", "basic");
                cm.desc = c.optString("desc", "");
                hand.add(cm);
            }

            log.clear();
            JSONArray la = o.optJSONArray("log");
            for (int i = 0; la != null && i < la.length(); i++) log.add(la.getString(i));

            if (selUid != null && !hasCard(selUid)) selUid = null;
            invalidate();
        } catch (Throwable t) {
            toast("状态解析失败:" + t.getClass().getSimpleName());
        }
    }

    private boolean hasCard(String uid) {
        for (CardModel c : hand) if (c.uid.equals(uid)) return true;
        return false;
    }

    private void engine(String js) {
        act.runOnUiThread(new Runnable() {
            @Override
            public void run() {
            }
        });
        if (act instanceof MainActivity) {
            ((MainActivity) act).engineEval(js);
        }
    }

    private PlayerModel self() {
        for (PlayerModel p : players) if (p.human) return p;
        return players.isEmpty() ? null : players.get(0);
    }

    private PlayerModel bySeat(int seat) {
        for (PlayerModel p : players) if (p.seat == seat) return p;
        return null;
    }

    // ================================================================== drawing
    @Override
    protected void onSizeChanged(int w, int h, int ow, int oh) {
        super.onSizeChanged(w, h, ow, oh);
        W = w;
        H = h;
        S = Math.min(w / 960f, h / 432f);
    }

    private float dp(float v) {
        return v * S;
    }

    private float baseSize;

    private void setText(Paint p, float size, int color, boolean bold) {
        p.setTextSize(size * S);
        p.setColor(color);
        p.setFakeBoldText(bold);
    }

    private void box(Canvas c, float x, float y, float w, float h, int fillColor, int edge) {
        float r = dp(6);
        fill.setColor(fillColor);
        fill.setStyle(Paint.Style.FILL);
        c.drawRoundRect(new RectF(x, y, x + w, y + h), r, r, fill);
        if (edge != 0) {
            panelEdge.setColor(edge);
            panelEdge.setStrokeWidth(Math.max(1, dp(1)));
            c.drawRoundRect(new RectF(x, y, x + w, y + h), r, r, panelEdge);
        }
    }

    private void drawCentered(Canvas c, String s, float cx, float cy, Paint p) {
        float w = p.measureText(s);
        c.drawText(s, cx - w / 2, cy, p);
    }

    private Bitmap image(String asset) {
        int key = asset.hashCode();
        Bitmap b = bmp.get(key);
        if (b != null) return b;
        try {
            InputStream in = act.getAssets().open(asset);
            b = android.graphics.BitmapFactory.decodeStream(in);
            in.close();
        } catch (Throwable t) {
            b = null;
        }
        bmp.put(key, b);
        return b;
    }

    private void drawImage(Canvas c, String asset, float x, float y, float w, float h) {
        Bitmap b = image(asset);
        if (b == null) {
            fill.setColor(Color.rgb(16, 30, 40));
            c.drawRect(x, y, x + w, y + h, fill);
            return;
        }
        Rect src = new Rect(0, 0, b.getWidth(), b.getHeight());
        c.drawBitmap(b, src, new RectF(x, y, x + w, y + h), img);
    }

    @Override
    protected void onDraw(Canvas c) {
        super.onDraw(c);
        hits.clear();
        c.drawRect(0, 0, W, H, bg);

        float ox = (W - 960 * S) / 2f;
        float oy = (H - 432 * S) / 2f;
        c.save();
        c.translate(ox, oy);

        drawTop(c);

        if (!engineReady && !simplified) {
            drawCenterText(c, "正在装载规则引擎…");
        } else if (simplified) {
            drawCenterText(c, "此设备缺少系统 WebView 组件。\n请联系我获取「纯原生版」安装包。");
        } else if (over) {
            drawGameOver(c);
        } else {
            drawTable(c);
            drawOpponents(c);
            drawSelf(c);
            drawHand(c);
        }
        drawToast(c);
        c.restore();
        if (engineReady && !simplified && !over) {
            tickAi();
        }
    }

    private long lastTick = 0;

    private void tickAi() {
        long now = System.currentTimeMillis();
        if (now - lastTick < 900) return;
        PlayerModel cur = bySeat(current);
        if (cur == null) return;
        boolean needAi = !cur.human || !pending.isEmpty();
        if (!needAi) return;
        lastTick = now;
        engine("ICNative.tick()");
    }

    private void drawCenterText(Canvas c, String s) {
        String[] lines = s.split("\n");
        setText(text, 20, C_INK, false);
        for (int i = 0; i < lines.length; i++) {
            drawCentered(c, lines[i], 480 * S, (190 + i * 30) * S, text);
        }
    }

    private void drawTop(Canvas c) {
        box(c, 0, 0, 960 * S, 26 * S, Color.rgb(6, 16, 24), 0);
        setText(title, 13, C_INK, true);
        c.drawText("铁幕博弈", 10 * S, 18 * S, title);
        setText(text, 9, C_DIM, false);
        if (current >= 0 && !players.isEmpty()) {
            PlayerModel cur = bySeat(current);
            String who = cur == null ? "" : (cur.human ? "你的回合" : cur.name + " 的回合");
            drawCentered(c, "第 " + round + " 轮 · " + who, 480 * S, 17 * S, text);
        }
        setText(textDim, 8, C_DIM, false);
        String ph = "play".equals(phase) ? "出牌阶段" : phase;
        if ("discard".equals(pending)) ph = "弃牌";
        if ("mousuan".equals(pending)) ph = "响应";
        float tw = text.measureText(ph);
        c.drawText(ph, 950 * S - tw, 17 * S, text);
    }

    private void drawTable(Canvas c) {
        // 世界地图桌面
        drawImage(c, "img/table_map.jpg", 120 * S, 32 * S, 720 * S, 240 * S);
        fill.setColor(Color.argb(205, 5, 12, 18));
        c.drawRect(120 * S, 32 * S, 840 * S, 272 * S, fill);
        panelEdge.setColor(Color.rgb(36, 72, 90));
        panelEdge.setStrokeWidth(Math.max(1, dp(1)));
        c.drawRoundRect(new RectF(120 * S, 32 * S, 840 * S, 272 * S), dp(20), dp(20), panelEdge);

        setText(title, 30, C_INK, true);
        drawCentered(c, String.valueOf(round), 480 * S, 150 * S, title);
        setText(textDim, 8, C_DIM, false);
        drawCentered(c, "ROUND", 480 * S, 166 * S, textDim);

        // 牌堆 / 弃牌
        drawImage(c, "img/card_back.jpg", 768 * S, 186 * S, 52 * S, 72 * S);
        setText(textDim, 8, C_DIM, false);
        drawCentered(c, "牌堆", 794 * S, 268 * S, textDim);
    }

    private void drawOpponents(Canvas c) {
        float[][] pos = {{6, 36}, {400, 4}, {794, 36}};
        int idx = 0;
        for (PlayerModel p : players) {
            if (p.human) continue;
            if (idx > 2) break;
            float x = pos[idx][0] * S, y = pos[idx][1] * S;
            drawSeat(c, p, x, y, 160 * S, 130 * S, false);
            idx++;
        }
    }

    private void drawSeat(Canvas c, PlayerModel p, float x, float y, float w, float h, boolean mine) {
        boolean active = p.seat == current;
        box(c, x, y, w, h, active ? Color.rgb(14, 34, 44) : Color.rgb(10, 20, 28),
                active ? C_CYAN : Color.rgb(40, 82, 100));
        // 头像底
        box(c, x + 5 * S, y + 5 * S, 44 * S, h - 10 * S, Color.rgb(16, 32, 44), Color.rgb(30, 60, 74));
        setText(title, 22, C_BONE, true);
        drawCentered(c, p.charName.length() > 0 ? p.charName.substring(p.charName.length() - 1) : "?",
                x + 27 * S, y + h / 2 + 8 * S, title);

        float tx = x + 54 * S;
        setText(title, 12, C_INK, true);
        c.drawText(p.country + " " + p.charName, tx, y + 18 * S, title);
        setText(textDim, 8, C_DIM, false);
        c.drawText(p.name + (p.human ? " · 你" : ""), tx, y + 30 * S, textDim);

        // 血量 / 支持 / 国力
        setText(text, 10, Color.rgb(255, 143, 120), false);
        c.drawText("血 " + p.hp + "/" + p.maxHp, tx, y + 46 * S, text);
        setText(text, 10, C_CYAN, false);
        c.drawText("支持 " + p.sup + "/" + p.maxSup, tx + 52 * S, y + 46 * S, text);
        setText(text, 11, C_BONE, true);
        c.drawText("国力 " + p.power, tx, y + 62 * S, text);

        // 状态
        float sx = tx;
        if (p.martial) { setText(textDim, 8, C_CYAN, false); c.drawText("戒严", sx, y + 78 * S, textDim); sx += 30 * S; }
        if (p.silenced) { setText(textDim, 8, Color.rgb(255, 176, 138), false); c.drawText("威慑", sx, y + 78 * S, textDim); sx += 30 * S; }
        if (p.ally != null && p.ally >= 0) { setText(textDim, 8, C_OK, false); c.drawText("同盟", sx, y + 78 * S, textDim); }

        // 技能按钮
        float bk = x + w - 40 * S;
        box(c, bk, y + 4 * S, 36 * S, 16 * S, Color.rgb(24, 44, 56), Color.rgb(70, 120, 140));
        setText(text, 9, C_DIM, false);
        drawCentered(c, "技能", bk + 18 * S, y + 15 * S, text);
        hits.add(new Hit((int) bk, (int) (y + 4 * S), (int) (36 * S), (int) (16 * S), "skills", p));

        // 手牌数
        setText(textDim, 8, C_DIM, false);
        c.drawText("手牌 " + p.hand, tx, y + h - 8 * S, textDim);

        if (!p.alive) {
            fill.setColor(Color.argb(150, 0, 0, 0));
            c.drawRect(x, y, x + w, y + h, fill);
            setText(title, 16, C_RED, true);
            drawCentered(c, "出局", x + w / 2, y + h / 2, title);
        } else if ("dead".equals(p.status) || "retired".equals(p.status)) {
            fill.setColor(Color.argb(110, 0, 0, 0));
            c.drawRect(x, y, x + w, y + h, fill);
            setText(title, 13, "dead".equals(p.status) ? C_RED : C_GOLD, true);
            drawCentered(c, "dead".equals(p.status) ? "死亡" : "下野", x + w / 2, y + h / 2, title);
        }

        hits.add(new Hit((int) x, (int) y, (int) w, (int) h, "seat", p));
    }

    private void drawSelf(Canvas c) {
        PlayerModel me = self();
        if (me == null) return;
        float x = 6 * S, y = 276 * S, w = 200 * S, h = 120 * S;
        drawSeat(c, me, x, y, w, h, true);

        // 技能按钮（可点击）
        float by = y + 84 * S;
        float bx = x + 6 * S;
        for (SkillModel s : me.skills) {
            float bw = 52 * S;
            boolean usable = "active".equals(s.kind) || "limited".equals(s.kind);
            box(c, bx, by, bw, 20 * S, usable ? Color.rgb(36, 70, 84) : Color.rgb(18, 32, 42),
                    usable ? C_GOLD : Color.rgb(46, 66, 76));
            setText(text, 10, usable ? C_GOLD : C_DIM, false);
            drawCentered(c, s.name, bx + bw / 2, by + 14 * S, text);
            hits.add(new Hit((int) bx, (int) by, (int) bw, (int) (20 * S), "skill", s));
            bx += bw + 5 * S;
        }

        // 结束出牌
        float ex = 860 * S, ey = 330 * S, ew = 94 * S, eh = 54 * S;
        box(c, ex, ey, ew, eh, Color.rgb(24, 56, 70), C_CYAN);
        setText(title, 13, C_INK, true);
        drawCentered(c, "结束出牌", ex + ew / 2, ey + 24 * S, title);
        setText(textDim, 7, C_DIM, false);
        drawCentered(c, "END", ex + ew / 2, ey + 40 * S, textDim);
        hits.add(new Hit((int) ex, (int) ey, (int) ew, (int) eh, "end", null));

        // 弃牌确认按钮
        if ("discard".equals(pending)) {
            float dx = 600 * S, dy = 282 * S;
            box(c, dx, dy, 120 * S, 26 * S, Color.rgb(40, 80, 60), C_OK);
            setText(text, 12, C_INK, true);
            drawCentered(c, "确认弃牌", dx + 60 * S, dy + 18 * S, text);
            hits.add(new Hit((int) dx, (int) dy, (int) (120 * S), (int) (26 * S), "discard", null));
        }

        // 谋算两个按钮
        if ("mousuan".equals(pending)) {
            float dx = 430 * S, dy = 282 * S;
            box(c, dx, dy, 120 * S, 26 * S, Color.rgb(70, 40, 30), C_RED);
            setText(text, 12, C_INK, true);
            drawCentered(c, "承受", dx + 60 * S, dy + 18 * S, text);
            hits.add(new Hit((int) dx, (int) dy, (int) (120 * S), (int) (26 * S), "msNo", null));
            box(c, dx + 130 * S, dy, 150 * S, 26 * S, Color.rgb(40, 80, 60), C_OK);
            drawCentered(c, "谋算转移", dx + 205 * S, dy + 18 * S, text);
            hits.add(new Hit((int) (dx + 130 * S), (int) dy, (int) (150 * S), (int) (26 * S), "msYes", null));
        }

        // 战报
        float lx = 214 * S, ly = 276 * S, lw = 300 * S, lh = 120 * S;
        box(c, lx, ly, lw, lh, Color.rgb(8, 18, 26), Color.rgb(36, 72, 90));
        setText(textDim, 8, C_DIM, false);
        c.drawText("战报", lx + 6 * S, ly + 12 * S, textDim);
        setText(text, 8, Color.rgb(200, 214, 216), false);
        int start = Math.max(0, log.size() - 7);
        for (int i = start; i < log.size(); i++) {
            String line = log.get(i);
            if (line.length() > 34) line = line.substring(0, 34) + "…";
            c.drawText(line, lx + 6 * S, ly + (26 + (i - start) * 13) * S, text);
        }
    }

    private void drawHand(Canvas c) {
        int n = hand.size();
        if (n == 0) return;
        float cw = 66 * S, ch = 92 * S;
        float step = Math.min(66 * S, (520 * S) / Math.max(1, n));
        float total = step * (n - 1);
        float left = 480 * S - total / 2 - cw / 2;
        float baseY = 336 * S;
        boolean usableTurn = "play".equals(phase) && "".equals(pending);
        boolean mine = bySeat(current) != null && bySeat(current).human;

        for (int i = 0; i < n; i++) {
            CardModel cd = hand.get(i);
            float x = left + i * step;
            float y = baseY + Math.abs(i - (n - 1) / 2f) * 3 * S;
            boolean selected = cd.uid.equals(selUid);
            if (selected) y -= 12 * S;
            boolean dim = mine && !selected && selUid == null && "discard".equals(pending) == false && !usableTurn
                    && false;
            boolean discardMode = "discard".equals(pending);
            boolean chosen = discardMode && picked.contains(cd.uid);

            box(c, x, y, cw, ch, chosen ? Color.rgb(50, 70, 40) : Color.rgb(12, 26, 36),
                    chosen ? C_OK : (selected ? C_GOLD : Color.rgb(60, 110, 132)));
            if ("war".equals(cd.type)) drawImage(c, "img/art_war.jpg", x + 3 * S, y + 18 * S, cw - 6 * S, 50 * S);
            else if ("kill".equals(cd.type)) drawImage(c, "img/art_kill.jpg", x + 3 * S, y + 18 * S, cw - 6 * S, 50 * S);
            else if ("opinion".equals(cd.type)) drawImage(c, "img/art_opinion.jpg", x + 3 * S, y + 18 * S, cw - 6 * S, 50 * S);
            else {
                String cid = "war".equals(cd.type) ? "war" : cd.type;
                box(c, x + 3 * S, y + 18 * S, cw - 6 * S, 50 * S, petroColor(cid), Color.rgb(40, 70, 80));
                setText(title, 20, C_BONE, true);
                drawCentered(c, cd.name.substring(0, 1), x + cw / 2, y + 54 * S, title);
            }
            setText(title, 11, C_INK, true);
            drawCentered(c, cd.name, x + cw / 2, y + 14 * S, title);
            hits.add(new Hit((int) x, (int) y, (int) cw, (int) ch, "card", cd));
        }

        if (selUid != null) {
            setText(text, 10, C_GOLD, true);
            drawCentered(c, "选择一个目标（点对手）· 再点卡牌取消", 480 * S, 326 * S, text);
        } else if ("".equals(pending) && !over) {
            PlayerModel cur = bySeat(current);
            if (cur != null && !cur.human) {
                setText(text, 10, C_DIM, false);
                drawCentered(c, cur.name + " 行动中…", 480 * S, 326 * S, text);
            }
        }
    }

    private int petroColor(String t) {
        if ("oil".equals(t)) return Color.rgb(60, 44, 24);
        if ("nuke".equals(t)) return Color.rgb(58, 26, 20);
        if ("ally".equals(t)) return Color.rgb(20, 44, 54);
        return Color.rgb(22, 40, 48);
    }

    private void drawGameOver(Canvas c) {
        box(c, 300 * S, 120 * S, 360 * S, 200 * S, Color.rgb(10, 22, 32), C_CYAN);
        PlayerModel w = bySeat(winner);
        setText(title, 28, C_INK, true);
        drawCentered(c, winner == 0 ? "胜 利" : "出 局", 480 * S, 180 * S, title);
        setText(text, 12, C_DIM, false);
        drawCentered(c, w == null ? "" : (w.name + " 成为最后的幸存者"), 480 * S, 210 * S, text);
        float bx = 400 * S, by = 240 * S;
        box(c, bx, by, 160 * S, 40 * S, Color.rgb(24, 56, 70), C_CYAN);
        setText(title, 14, C_INK, true);
        drawCentered(c, "再来一局", bx + 80 * S, by + 26 * S, title);
        hits.add(new Hit((int) bx, (int) by, (int) (160 * S), (int) (40 * S), "restart", null));
    }

    private void drawToast(Canvas c) {
        if (toast == null || toast.length() == 0 || System.currentTimeMillis() > toastUntil) return;
        setText(text, 10, C_INK, false);
        float w = text.measureText(toast) + 24 * S;
        box(c, 480 * S - w / 2, 6 * S, w, 20 * S, Color.argb(230, 20, 40, 52), C_CYAN);
        drawCentered(c, toast, 480 * S, 20 * S, text);
    }

    // ================================================================== input
    private final List<String> picked = new ArrayList<String>();

    @Override
    public boolean onTouchEvent(MotionEvent e) {
        if (e.getAction() != MotionEvent.ACTION_DOWN) return true;
        float ox = (W - 960 * S) / 2f;
        float oy = (H - 432 * S) / 2f;
        int x = (int) (e.getX() - ox);
        int y = (int) (e.getY() - oy);
        for (int i = hits.size() - 1; i >= 0; i--) {
            Hit h = hits.get(i);
            if (x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h) {
                onHit(h);
                invalidate();
                return true;
            }
        }
        return true;
    }

    private void onHit(Hit h) {
        if ("skills".equals(h.act) && h.arg instanceof PlayerModel) {
            PlayerModel p = (PlayerModel) h.arg;
            StringBuilder sb = new StringBuilder(p.charName).append(" · ").append(p.name).append("\n");
            for (SkillModel s : p.skills) sb.append("【").append(s.name).append("】").append(s.desc).append("\n");
            new android.app.AlertDialog.Builder(act).setTitle(p.country + " " + p.charName)
                    .setMessage(sb.toString()).setPositiveButton("知道了", null).show();
            return;
        }
        if ("skill".equals(h.act) && h.arg instanceof SkillModel) {
            SkillModel s = (SkillModel) h.arg;
            if ("jiaoyi".equals(s.id)) {
                if (!hand.isEmpty()) {
                    giveUid = hand.get(0).uid;
                    toast("请选择要交出的手牌？已自动选择第一张");
                }
                return;
            }
            if ("yinzhan".equals(s.id)) {
                toast("引战：请选择开战方（点左侧对手）");
                return;
            }
            engine("ICNative.skill('" + s.id + "','')");
            return;
        }
        if ("seat".equals(h.act) && h.arg instanceof PlayerModel) {
            PlayerModel p = (PlayerModel) h.arg;
            if (selUid != null) {
                engine("ICNative.play('" + selUid + "'," + p.seat + ")");
                selUid = null;
                return;
            }
            if (giveUid != null) {
                engine("ICNative.skill('jiaoyi','{\"card\":\"" + giveUid + "\",\"target\":" + p.seat + "}')");
                giveUid = null;
                return;
            }
        }
        if ("card".equals(h.act) && h.arg instanceof CardModel) {
            CardModel cd = (CardModel) h.arg;
            if ("discard".equals(pending)) {
                if (picked.contains(cd.uid)) picked.remove(cd.uid);
                else picked.add(cd.uid);
                return;
            }
            if (giveUid != null) { giveUid = cd.uid; toast("已选中，点一名对手交出"); return; }
            if ("oil".equals(cd.type) || "heal".equals(cd.type)) {
                engine("ICNative.play('" + cd.uid + "',0)");
                selUid = null;
                return;
            }
            selUid = cd.uid.equals(selUid) ? null : cd.uid;
            if (selUid != null) {
                toast("选择一个目标");
            }
            return;
        }
        if ("end".equals(h.act)) {
            if (selUid != null) { selUid = null; return; }
            engine("ICNative.endTurn()");
            return;
        }
        if ("discard".equals(h.act)) {
            StringBuilder sb = new StringBuilder("[");
            for (int i = 0; i < picked.size(); i++) {
                if (i > 0) sb.append(",");
                sb.append("\"").append(picked.get(i)).append("\"");
            }
            sb.append("]");
            engine("ICNative.discard('" + sb + "')");
            picked.clear();
            return;
        }
        if ("msNo".equals(h.act)) { engine("ICNative.mousuan(false,0)"); return; }
        if ("msYes".equals(h.act)) {
            if (current == 0) {
                toast("已按规则弃置价值最低的两张");
                engine("ICNative.mousuan(true,0)");
            }
            return;
        }
        if ("restart".equals(h.act)) {
            engine("ICNative.start('abe','putin','normal')");
            return;
        }
    }

    boolean handleBack() {
        if (selUid != null) { selUid = null; invalidate(); return true; }
        return false;
    }
}
