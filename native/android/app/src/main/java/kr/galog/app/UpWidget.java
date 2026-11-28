package kr.galog.app;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.view.View;
import android.widget.RemoteViews;

import org.json.JSONArray;
import org.json.JSONObject;

/** 가록 위젯 ④ 다가오는 일 — 가까운 날 두 줄. 처음에는 숨김 */
public class UpWidget extends AppWidgetProvider {
    @Override public void onUpdate(Context c, AppWidgetManager m, int[] ids) { for (int id : ids) draw(c, m, id); }
    @Override public void onDeleted(Context c, int[] ids) { for (int id : ids) WidgetData.clear(c, id); }

    /** 다가오는 일(2026-11-29 새 위젯 — 아이폰 UpView 와 같음): 이번 주 달력 줄 + 가계부 일정 · 갚을 날 · 반려동물 · 육아의 다가오는 일을 날짜순으로 두 줄 */
    static void draw(Context c, AppWidgetManager m, int id) {
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget_up);
        WidgetData.head(v, "ledger", WidgetData.INK);
        v.setTextViewText(R.id.w_name, "다가오는 일 · 이번 주");
        v.setOnClickPendingIntent(R.id.w_root, WidgetData.open(c, "ledger", id * 10));
        int[] R_ = {R.id.r1, R.id.r2}, DD = {R.id.dd1, R.id.dd2}, UT = {R.id.ut1, R.id.ut2}, UA = {R.id.ua1, R.id.ua2};
        for (int r : R_) v.setViewVisibility(r, View.GONE);
        JSONObject ls = WidgetData.snap(c, "ledger");
        JSONArray wk = ls == null ? null : ls.optJSONArray("wk");
        int[] W = {R.id.wk0, R.id.wk1, R.id.wk2, R.id.wk3, R.id.wk4, R.id.wk5, R.id.wk6};
        String[] WD = {"일", "월", "화", "수", "목", "금", "토"};
        if (wk != null && wk.length() >= 7) {
            v.setViewVisibility(R.id.u_week, View.VISIBLE);
            for (int i = 0; i < 7; i++) {
                JSONObject o = wk.optJSONObject(i); if (o == null) continue;
                boolean on = o.optInt("on") == 1, has = o.optInt("has") == 1;
                v.setTextViewText(W[i], WD[i] + "\n" + o.optInt("d") + (has ? "\n•" : "\n "));
                v.setInt(W[i], "setBackgroundResource", on ? R.drawable.w_fill_cal : android.R.color.transparent);
                v.setTextColor(W[i], on ? 0xFFFFFFFF : WidgetData.INK);
            }
        }
        java.util.List<Object[]> L = new java.util.ArrayList<>();
        add(L, ls == null ? null : ls.optJSONArray("ev"), WidgetData.CAL);
        add(L, WidgetData.up(ls), WidgetData.LEDGER);
        add(L, WidgetData.up(WidgetData.snap(c, "pet")), WidgetData.PET);
        add(L, WidgetData.up(WidgetData.snap(c, "baby")), WidgetData.BABY);
        java.util.Collections.sort(L, (x, y) -> Integer.compare((int) x[0], (int) y[0]));
        if (!WidgetData.show(c, id)) {
            v.setTextViewText(R.id.u_empty, "일정 숨김 · 길게 눌러 「숫자 보이기」");
        } else if (L.isEmpty()) {
            v.setTextViewText(R.id.u_empty, ls == null ? "가록 앱을 한 번 열면 여기에 다가오는 일이 보입니다." : "앞으로 다가오는 일이 없습니다.");
        } else {
            v.setTextViewText(R.id.u_empty, "");
            for (int i = 0; i < Math.min(2, L.size()); i++) {
                Object[] x = L.get(i); int dd = (int) x[0], col = (int) x[2];
                v.setViewVisibility(R_[i], View.VISIBLE);
                v.setTextViewText(DD[i], dd == 0 ? "오늘" : dd == 1 ? "내일" : "D-" + dd);
                v.setInt(DD[i], "setBackgroundResource", WidgetData.fillRes(col));
                v.setTextColor(DD[i], 0xFFFFFFFF);
                v.setTextViewText(UT[i], (String) x[1]);
                v.setTextViewText(UA[i], "");
            }
        }
        m.updateAppWidget(id, v);
    }

    static void add(java.util.List<Object[]> L, JSONArray a, int col) {
        if (a == null) return;
        for (int i = 0; i < a.length(); i++) {
            JSONObject u = a.optJSONObject(i); if (u == null) continue;
            int dd = u.optInt("dd"); String t = u.optString("t", "");
            if (dd < 0 || t.isEmpty()) continue;
            L.add(new Object[]{dd, t, col});
        }
    }
}
