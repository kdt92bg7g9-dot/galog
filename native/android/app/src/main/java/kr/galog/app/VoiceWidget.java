package kr.galog.app;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.widget.RemoteViews;

/** 가록 위젯 ⑤ 말로 기록(2026-11-27 대표 「위젯에 한 줄 기록을 음성 인식으로 바로」) — 기록을 읽지 않고, 누르면 앱이 열리며 바로 듣기 시작(저장 전 확인은 화면에서) */
public class VoiceWidget extends AppWidgetProvider {
    @Override public void onUpdate(Context c, AppWidgetManager m, int[] ids) {
        for (int id : ids) {
            RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget_quick_small);
            v.setInt(R.id.w_root, "setBackgroundResource", WidgetData.fillRes(WidgetData.SEAL));
            WidgetData.head(v, "all", 0xFFFFFFFF); v.setTextViewText(R.id.w_name, "가록");
            v.setImageViewResource(R.id.s_icon, R.drawable.w_ic_mic);
            v.setTextViewText(R.id.s_label, "말로 기록");
            v.setTextViewText(R.id.s_sub, "「밥 40g」처럼 말합니다");
            v.setOnClickPendingIntent(R.id.w_root, WidgetData.open(c, "voice", 900000 + id));
            m.updateAppWidget(id, v);
        }
    }
}
