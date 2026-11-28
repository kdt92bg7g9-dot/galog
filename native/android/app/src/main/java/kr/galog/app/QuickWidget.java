package kr.galog.app;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.os.Bundle;
import android.widget.RemoteViews;

/** 가록 위젯 ① 바로 기록 — 기록을 읽지 않고, 누르면 기록 창을 엶(저장은 이용자가 화면에서) */
public class QuickWidget extends AppWidgetProvider {
    @Override public void onUpdate(Context c, AppWidgetManager m, int[] ids) { for (int id : ids) draw(c, m, id); }
    @Override public void onAppWidgetOptionsChanged(Context c, AppWidgetManager m, int id, Bundle o) { draw(c, m, id); }
    @Override public void onDeleted(Context c, int[] ids) { for (int id : ids) WidgetData.clear(c, id); }

    static void draw(Context c, AppWidgetManager m, int id) {
        String svc = WidgetData.svc(c, id, "all");
        Object[][] a = WidgetData.acts(svc);
        int minW = m.getAppWidgetOptions(id).getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 250);
        RemoteViews v;
        if (minW < 200 && "all".equals(svc)) {
            v = new RemoteViews(c.getPackageName(), R.layout.widget_quick_two);
            v.setOnClickPendingIntent(R.id.b_plus, WidgetData.open(c, "plus", id * 10));
            v.setOnClickPendingIntent(R.id.b_voice, WidgetData.open(c, "voice", id * 10 + 1));
        } else if (minW < 200) {
            Object[] f = "all".equals(svc) ? new Object[]{"oneline", "한 줄 기록", R.drawable.w_ic_pen, WidgetData.SEAL} : a[0];
            v = new RemoteViews(c.getPackageName(), R.layout.widget_quick_small);
            v.setInt(R.id.w_root, "setBackgroundResource", WidgetData.fillRes((int) f[3]));
            WidgetData.head(v, svc, 0xFFFFFFFF);
            v.setImageViewResource(R.id.s_icon, (int) f[2]);
            v.setTextViewText(R.id.s_label, (String) f[1]);
            v.setTextViewText(R.id.s_sub, "all".equals(svc) ? "가계부 · 반려동물 · 육아" : "누르면 바로 열립니다");
            v.setOnClickPendingIntent(R.id.w_root, WidgetData.open(c, (String) f[0], id * 10));
        } else {
            v = new RemoteViews(c.getPackageName(), R.layout.widget_quick);
            WidgetData.head(v, svc, WidgetData.INK);
            int[] B = {R.id.b1, R.id.b2, R.id.b3}, K = {R.id.k1, R.id.k2, R.id.k3}, I = {R.id.i1, R.id.i2, R.id.i3}, T = {R.id.t1, R.id.t2, R.id.t3};
            for (int i = 0; i < 3; i++) {
                int col = (int) a[i][3];
                v.setInt(B[i], "setBackgroundResource", i == 0 ? WidgetData.fillRes(col) : R.drawable.w_white);
                v.setInt(K[i], "setBackgroundResource", i == 0 ? R.drawable.w_glass : WidgetData.fillRes(col));
                v.setImageViewResource(I[i], (int) a[i][2]);
                v.setTextViewText(T[i], (String) a[i][1]);
                v.setTextColor(T[i], i == 0 ? 0xFFFFFFFF : WidgetData.INK);
                v.setOnClickPendingIntent(B[i], WidgetData.open(c, (String) a[i][0], id * 10 + i));
            }
        }
        m.updateAppWidget(id, v);
    }
}
