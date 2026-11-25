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

    static void draw(Context c, AppWidgetManager m, int id) {
        String svc = WidgetData.svc(c, id, "ledger");
        int col = WidgetData.color(svc);
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget_up);
        WidgetData.head(v, svc, WidgetData.INK);
        v.setTextViewText(R.id.w_right, "다가오는 일 ›");
        v.setOnClickPendingIntent(R.id.w_root, WidgetData.open(c, WidgetData.home(svc), id * 10));
        int[] R_ = {R.id.r1, R.id.r2}, DD = {R.id.dd1, R.id.dd2}, UT = {R.id.ut1, R.id.ut2}, UA = {R.id.ua1, R.id.ua2};
        for (int r : R_) v.setViewVisibility(r, View.GONE);
        JSONObject s = WidgetData.snap(c, svc);
        JSONArray up = WidgetData.up(s);
        if (!WidgetData.show(c, id)) {
            v.setTextViewText(R.id.u_empty, "숫자 숨김 · 길게 눌러 「숫자 보이기」");
        } else if (up == null || up.length() == 0) {
            v.setTextViewText(R.id.u_empty, s == null ? "가록 앱을 한 번 열면 여기에 다가오는 일이 보입니다." : "앞으로 60일 안에 다가오는 일이 없습니다.");
        } else {
            v.setTextViewText(R.id.u_empty, "");
            for (int i = 0; i < Math.min(2, up.length()); i++) {
                JSONObject u = up.optJSONObject(i);
                if (u == null) continue;
                int dd = u.optInt("dd");
                String b = u.has("end") && dd <= 0 ? "기간" : dd == 0 ? "오늘" : dd < 0 ? "지남" : "D-" + dd;
                v.setViewVisibility(R_[i], View.VISIBLE);
                v.setTextViewText(DD[i], b);
                v.setInt(DD[i], "setBackgroundResource", i == 0 ? WidgetData.fillRes(col) : R.drawable.w_soft);
                v.setTextColor(DD[i], i == 0 ? 0xFFFFFFFF : col);
                v.setTextViewText(UT[i], u.optString("t", ""));
                double amt = u.optDouble("amt", 0);
                v.setTextViewText(UA[i], amt > 0 ? WidgetData.won(amt) : "");
                v.setOnClickPendingIntent(R_[i], WidgetData.open(c, u.optString("go", WidgetData.home(svc)), id * 10 + 1 + i));
            }
        }
        m.updateAppWidget(id, v);
    }
}
