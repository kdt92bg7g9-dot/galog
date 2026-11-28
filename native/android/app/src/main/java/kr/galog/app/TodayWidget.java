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
        v.setViewVisibility(R.id.d_diary, View.GONE);
        v.setViewVisibility(R.id.d_cells, View.GONE);
        v.setViewVisibility(R.id.w_head, View.VISIBLE);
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
            diary(v, s.optString("name", ""), "반려동물 · 오늘", false, "산책", s.optInt("walkMin") + "분", "기록", s.optInt("n") + "건");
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
                v.setTextViewText(R.id.d_sub, "영유아 기록장을 고르면 수유 · 잠이 보입니다.");
            } else {
                double sh = s.optDouble("sleepH", 0);
                diary(v, s.optString("name", ""), "영유아 · 오늘", true, "수유", s.optInt("feeds") + "회", "잠", (sh == Math.rint(sh) ? String.valueOf((long) sh) : String.format(java.util.Locale.KOREA, "%.1f", sh)) + "시간");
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

    /** 다이어리 칸(2026-11-29 새 위젯 — 아이폰 DiaryBody 와 같은 모양) */
    static void diary(RemoteViews v, String name, String kind, boolean baby, String al, String a, String bl, String b) {
        int col = baby ? WidgetData.BABY : WidgetData.PET;
        v.setViewVisibility(R.id.w_head, View.GONE);
        v.setViewVisibility(R.id.d_diary, View.VISIBLE);
        v.setViewVisibility(R.id.d_cells, View.VISIBLE);
        String n0 = name.replace("(예시) ", "");
        v.setTextViewText(R.id.dv_av, n0.isEmpty() ? "·" : n0.substring(0, 1));
        v.setInt(R.id.dv_av, "setBackgroundResource", baby ? R.drawable.w_av_baby : R.drawable.w_av_pet);
        v.setTextColor(R.id.dv_av, col);
        v.setTextViewText(R.id.dv_nm, name.isEmpty() ? "다이어리" : name);
        v.setTextViewText(R.id.dv_kd, kind);
        v.setTextViewText(R.id.dv_a, a); v.setTextViewText(R.id.dv_al, al); v.setTextColor(R.id.dv_a, col);
        v.setTextViewText(R.id.dv_b, b); v.setTextViewText(R.id.dv_bl, bl); v.setTextColor(R.id.dv_b, col);
        int bg = baby ? R.drawable.w_soft_baby : R.drawable.w_soft_pet;
        v.setInt(R.id.dv_ca, "setBackgroundResource", bg); v.setInt(R.id.dv_cb, "setBackgroundResource", bg);
        v.setTextViewText(R.id.d_label, ""); v.setTextViewText(R.id.d_num, ""); v.setTextViewText(R.id.d_sub, "");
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
