package kr.galog.app;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.view.View;
import android.widget.RemoteViews;

import org.json.JSONArray;
import org.json.JSONObject;

/** 가록 위젯 ③ 오늘 한눈에 — 앱이 남긴 요약(이 휴대폰 안)만 읽음. 숫자는 「숫자 보이기」를 켜야 보임 */
public class TodayWidget extends AppWidgetProvider {
    @Override public void onUpdate(Context c, AppWidgetManager m, int[] ids) { for (int id : ids) draw(c, m, id); }
    @Override public void onDeleted(Context c, int[] ids) { for (int id : ids) WidgetData.clear(c, id); }

    static void draw(Context c, AppWidgetManager m, int id) {
        String svc = WidgetData.svc(c, id, "ledger");
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget_today);
        WidgetData.head(v, svc, WidgetData.INK);
        v.setOnClickPendingIntent(R.id.w_root, WidgetData.open(c, WidgetData.home(svc), id * 10));
        v.setViewVisibility(R.id.d_pet, View.GONE);
        v.setViewVisibility(R.id.d_tag, View.GONE);
        v.setTextColor(R.id.d_num, WidgetData.INK);
        JSONObject s = WidgetData.snap(c, svc);
        if (!WidgetData.show(c, id)) {
            v.setTextViewText(R.id.d_label, "숫자 숨김");
            v.setTextViewText(R.id.d_num, "••••••");
            v.setTextColor(R.id.d_num, 0x591F1B16);
            v.setTextViewText(R.id.d_sub, "길게 눌러 「숫자 보이기」");
        } else if (s == null) {
            v.setTextViewText(R.id.d_label, "");
            v.setTextViewText(R.id.d_num, "");
            v.setTextViewText(R.id.d_sub, "가록 앱을 한 번 열면 여기에 숫자가 보입니다.");
        } else if ("pet".equals(svc)) {
            String nm = s.optString("name", "");
            v.setTextViewText(R.id.d_label, (nm.isEmpty() ? "" : nm + " · ") + "오늘 ›");
            v.setTextViewText(R.id.d_num, "");
            v.setTextViewText(R.id.d_sub, "");
            v.setViewVisibility(R.id.d_pet, View.VISIBLE);
            v.setTextViewText(R.id.p1n, String.valueOf(s.optInt("meal")));
            v.setTextViewText(R.id.p2n, String.valueOf(s.optInt("walk")));
            v.setTextViewText(R.id.p3n, String.valueOf(s.optInt("poop")));
        } else if ("senior".equals(svc)) {
            if (s.optInt("none") > 0) {
                v.setTextViewText(R.id.d_label, "");
                v.setTextViewText(R.id.d_num, "");
                v.setTextViewText(R.id.d_sub, "부모님을 추가하면 오늘 복약 체크가 보입니다.");
            } else {
                String nm = s.optString("name", "");
                int tot = s.optInt("medTotal");
                v.setTextViewText(R.id.d_label, (nm.isEmpty() ? "" : nm + " · ") + "오늘 복약 ›");
                v.setTextViewText(R.id.d_num, tot > 0 ? s.optInt("medDone") + " / " + tot : "복용 약 없음");
                v.setTextViewText(R.id.d_sub, "");
                String bp = s.optString("bp", "");
                if (!bp.isEmpty()) tag(v, "최근 혈압 " + bp, WidgetData.SENIOR);
            }
        } else if ("baby".equals(svc)) {
            if (s.optInt("mom") > 0 || s.optInt("none") > 0) {
                v.setTextViewText(R.id.d_label, "");
                v.setTextViewText(R.id.d_num, "");
                v.setTextViewText(R.id.d_sub, "아기 기록장을 고르면 수유 · 기저귀가 보입니다.");
            } else {
                long lf = s.optLong("lastFeed");
                v.setTextViewText(R.id.d_label, "마지막 수유 ›");
                v.setTextViewText(R.id.d_num, lf > 0 ? ago(lf) : "기록 없음");
                v.setTextViewText(R.id.d_sub, s.optString("feedTxt", ""));
                tag(v, "오늘 기저귀 " + s.optInt("diaper") + "회", WidgetData.BABY);
            }
        } else {
            double sp = s.optDouble("spend", 0), pv = s.optDouble("prev", 0);
            v.setTextViewText(R.id.d_label, s.optInt("month") + "월 쓴 돈 ›");
            v.setTextViewText(R.id.d_num, WidgetData.won(sp) + "원");
            JSONArray d = s.optJSONArray("days");
            double w = 0; if (d != null) for (int i = 0; i < d.length(); i++) w += d.optDouble(i, 0);
            v.setTextViewText(R.id.d_sub, "최근 7일 " + WidgetData.won(w) + "원");
            if (pv > 0 && sp > 0) {
                long pct = Math.round((sp - pv) / pv * 100);
                tag(v, (pct >= 0 ? "▲ " : "▼ ") + Math.abs(pct) + "% 전월 대비", WidgetData.LEDGER);
            }
        }
        m.updateAppWidget(id, v);
    }

    static void tag(RemoteViews v, String t, int col) {
        v.setViewVisibility(R.id.d_tag, View.VISIBLE);
        v.setTextViewText(R.id.d_tag, t);
        v.setTextColor(R.id.d_tag, col);
    }

    /** 「2시간 10분 전」 — 위젯은 30분마다, 그리고 앱을 열 때마다 새로 그림 */
    static String ago(long ms) {
        long m = Math.max(0, (System.currentTimeMillis() - ms) / 60000);
        if (m < 1) return "방금";
        if (m < 60) return m + "분 전";
        long h = m / 60; if (h < 24) return h + "시간 " + (m % 60) + "분 전";
        return (h / 24) + "일 전";
    }
}
