package kr.galog.app;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.widget.RemoteViews;

import org.json.JSONObject;

/** 가록 위젯 「오늘 할 일」(2026-11-29 대표 「위젯 이걸로」) — 앱 「오늘」이 남긴 할 일 수 · 첫 할 일만 읽음(이 휴대폰 안). 처음에는 가림 */
public class TodoWidget extends AppWidgetProvider {
    @Override public void onUpdate(Context c, AppWidgetManager m, int[] ids) { for (int id : ids) draw(c, m, id); }
    @Override public void onDeleted(Context c, int[] ids) { for (int id : ids) WidgetData.clear(c, id); }

    static void draw(Context c, AppWidgetManager m, int id) {
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget_todo);
        v.setOnClickPendingIntent(R.id.w_root, WidgetData.open(c, "ledger", id * 10));
        JSONObject s = WidgetData.snap(c, "todo");
        int n = s == null ? 0 : s.optInt("n");
        v.setTextViewText(R.id.t_n, n > 0 ? "해야 할 일 " + n + "건" : "해야 할 일");
        if (s == null) { v.setTextViewText(R.id.t_t, ""); v.setTextViewText(R.id.t_s, "가록 앱의 「오늘」을 한 번 열면 여기에 보입니다."); }
        else if (!WidgetData.show(c, id)) { v.setTextViewText(R.id.t_t, "••••"); v.setTextViewText(R.id.t_s, "길게 눌러 「내용 보이기」"); }
        else if (n == 0) { v.setTextViewText(R.id.t_t, "오늘 · 내일 챙길 일이 없습니다"); v.setTextViewText(R.id.t_s, ""); }
        else { v.setTextViewText(R.id.t_t, s.optString("t", "")); v.setTextViewText(R.id.t_s, s.optString("sub", "")); }
        m.updateAppWidget(id, v);
    }
}
