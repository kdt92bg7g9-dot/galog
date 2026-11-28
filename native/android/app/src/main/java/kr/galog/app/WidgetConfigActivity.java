package kr.galog.app;

import android.app.Activity;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProviderInfo;
import android.content.Intent;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Bundle;
import android.view.Gravity;
import android.view.ViewGroup;
import android.widget.Button;
import android.widget.CheckBox;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

/** 위젯을 놓을 때 · 길게 눌러 다시 고를 때 여는 창: 가계부 · 반려동물 · 육아 고르기 + (숫자 위젯) 숫자 보이기 */
public class WidgetConfigActivity extends Activity {
    private int id = AppWidgetManager.INVALID_APPWIDGET_ID;
    private String pick;

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        setResult(RESULT_CANCELED);
        Bundle ex = getIntent().getExtras();
        if (ex != null) id = ex.getInt(AppWidgetManager.EXTRA_APPWIDGET_ID, AppWidgetManager.INVALID_APPWIDGET_ID);
        if (id == AppWidgetManager.INVALID_APPWIDGET_ID) { finish(); return; }
        AppWidgetManager m = AppWidgetManager.getInstance(this);
        AppWidgetProviderInfo info = m.getAppWidgetInfo(id);
        final String kind = info == null ? "" : info.provider.getShortClassName();
        final boolean quick = kind.endsWith("QuickWidget"), care = kind.endsWith("CareWidget"), todo = kind.endsWith("TodoWidget"), spend = kind.endsWith("SpendWidget");
        pick = WidgetData.svc(this, id, quick ? "all" : (care || spend) ? "1" : todo ? "todo" : "ledger");

        float dp = getResources().getDisplayMetrics().density;
        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setPadding((int) (22 * dp), (int) (28 * dp), (int) (22 * dp), (int) (22 * dp));
        root.setBackgroundColor(WidgetData.PAPER);
        TextView t = new TextView(this);
        t.setText(quick ? "어느 기록을 바로 열까요?" : care ? "어느 돌봄 대상을 볼까요?" : todo ? "오늘 할 일" : spend ? "어느 가계부를 볼까요?" : "어느 서비스를 볼까요?");
        t.setTextSize(19); t.setTypeface(Typeface.DEFAULT_BOLD); t.setTextColor(WidgetData.INK);
        root.addView(t);

        final org.json.JSONArray careL = care ? CareWidget.list(this) : null;
        final org.json.JSONArray spL = spend ? SpendWidget.list(this) : null;
        final String[] keys = todo ? new String[0] : spend ? careKeys(spL) : care ? careKeys(careL) : quick ? new String[]{"all", "ledger", "pet", "baby"} : new String[]{"ledger", "pet", "baby"};
        final Button[] bs = new Button[keys.length];
        for (int i = 0; i < keys.length; i++) {
            final String k = keys[i];
            Button btn = new Button(this);
            btn.setAllCaps(false);
            btn.setText(spend ? spLabel(spL, k) : care ? careLabel(careL, k) : "all".equals(k) ? "모두 (지출 · 산책 · 수유)" : WidgetData.name(k));
            btn.setTextSize(16);
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, (int) (52 * dp));
            lp.topMargin = (int) (10 * dp);
            btn.setLayoutParams(lp);
            btn.setOnClickListener(x -> { pick = k; paint(bs, keys, dp); });
            bs[i] = btn;
            root.addView(btn);
        }
        paint(bs, keys, dp);

        final CheckBox show = new CheckBox(this);
        if (!quick) {
            show.setText(todo ? "내용 보이기 (홈 화면에서 다른 사람이 볼 수 있습니다)" : "숫자 보이기 (홈 화면에서 다른 사람이 볼 수 있습니다)");
            show.setTextColor(WidgetData.INK);
            show.setChecked(WidgetData.show(this, id));
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            lp.topMargin = (int) (16 * dp);
            show.setLayoutParams(lp);
            root.addView(show);
        }

        Button done = new Button(this);
        done.setAllCaps(false);
        done.setText("완료");
        done.setTextColor(0xFFFFFFFF);
        done.setBackground(round(WidgetData.INK, 26 * dp));
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, (int) (52 * dp));
        lp.topMargin = (int) (22 * dp);
        done.setLayoutParams(lp);
        done.setOnClickListener(x -> {
            WidgetData.setConf(this, id, pick, !quick && show.isChecked());
            if (care) CareWidget.draw(this, m, id);
            else if (todo) TodoWidget.draw(this, m, id);
            else if (spend) SpendWidget.draw(this, m, id);
            else if (quick) QuickWidget.draw(this, m, id);
            else if (kind.endsWith("TodayWidget")) TodayWidget.draw(this, m, id);
            else UpWidget.draw(this, m, id);
            setResult(RESULT_OK, new Intent().putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, id));
            finish();
        });
        root.addView(done);
        root.setGravity(Gravity.TOP);
        ScrollView sv = new ScrollView(this);
        sv.addView(root);
        setContentView(sv);
    }

    /** 「돌봄 대상」 위젯: 앱이 남긴 대상 순서대로 1 ~ 6 */
    private static String[] careKeys(org.json.JSONArray L) {
        int n = L == null ? 1 : Math.max(1, Math.min(6, L.length()));
        String[] k = new String[n]; for (int i = 0; i < n; i++) k[i] = String.valueOf(i + 1); return k;
    }
    private static String careLabel(org.json.JSONArray L, String k) {
        org.json.JSONObject t = L == null ? null : L.optJSONObject(Integer.parseInt(k) - 1);
        return t == null ? "가록 앱의 「오늘」을 먼저 열어 주시길 바랍니다" : t.optString("name") + " · " + t.optString("kind");
    }

    private static String spLabel(org.json.JSONArray L, String k) {
        org.json.JSONObject t = L == null ? null : L.optJSONObject(Integer.parseInt(k) - 1);
        return t == null ? "가록 앱의 가계부를 먼저 열어 주시길 바랍니다" : t.optString("name", "나");
    }

    private void paint(Button[] bs, String[] keys, float dp) {
        for (int i = 0; i < bs.length; i++) {
            boolean on = keys[i].equals(pick);
            int col = WidgetData.color(keys[i]);
            bs[i].setBackground(on ? round(col, 26 * dp) : round(0xFFFFFFFF, 26 * dp));
            bs[i].setTextColor(on ? 0xFFFFFFFF : WidgetData.INK);
        }
    }

    private static GradientDrawable round(int color, float r) {
        GradientDrawable g = new GradientDrawable();
        g.setColor(color);
        g.setCornerRadius(r);
        return g;
    }
}
