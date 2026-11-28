package kr.galog.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.view.View;
import android.widget.RemoteViews;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.Calendar;

/** 가록 위젯 ⑥ 돌봄 대상(2026-11-28 대표 「위젯 새 모양」) — 앱 「오늘」 카드와 같은 내용. 앱이 남긴 요약(snap.care, 이 휴대폰 안)만 읽음. 숫자는 「숫자 보이기」를 켜야 보임 */
public class CareWidget extends AppWidgetProvider {
    @Override public void onUpdate(Context c, AppWidgetManager m, int[] ids) { for (int id : ids) draw(c, m, id); }
    @Override public void onDeleted(Context c, int[] ids) { for (int id : ids) WidgetData.clear(c, id); }

    static final int[] TL = {R.id.c_t1, R.id.c_t2, R.id.c_t3, R.id.c_t4}, LL = {R.id.c_l1, R.id.c_l2, R.id.c_l3, R.id.c_l4}, VL = {R.id.c_v1, R.id.c_v2, R.id.c_v3, R.id.c_v4}, SL = {R.id.c_s1, R.id.c_s2, R.id.c_s3, R.id.c_s4};

    static JSONArray list(Context c) { JSONObject s = WidgetData.snap(c, "care"); return s == null ? null : s.optJSONArray("t"); }

    static void draw(Context c, AppWidgetManager m, int id) {
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget_care);
        JSONArray L = list(c);
        int idx = 1; try { idx = Integer.parseInt(WidgetData.svc(c, id, "1")); } catch (Exception e) { idx = 1; }
        if (L == null || L.length() == 0) {
            v.setTextViewText(R.id.c_av, "家"); v.setTextViewText(R.id.c_name, "돌봄 대상"); v.setViewVisibility(R.id.c_kind, View.GONE);
            v.setViewVisibility(R.id.c_row, View.GONE); v.setViewVisibility(R.id.c_empty, View.VISIBLE);
            v.setTextViewText(R.id.c_empty, "가록 앱의 「오늘」을 한 번 열면 여기에 돌봄 대상이 보입니다.");
            v.setOnClickPendingIntent(R.id.w_root, WidgetData.open(c, "ledger", id * 10 + 6));
            m.updateAppWidget(id, v); return;
        }
        JSONObject t = L.optJSONObject(Math.max(0, Math.min(idx - 1, L.length() - 1)));
        if (t == null) t = new JSONObject();
        int col = WidgetData.SEAL; try { col = Color.parseColor(t.optString("col", "#A8432F")); } catch (Exception e) {}
        boolean show = WidgetData.show(c, id);
        String nm = t.optString("name", "");
        v.setTextViewText(R.id.c_av, nm.isEmpty() ? "家" : nm.substring(0, 1));
        v.setInt(R.id.c_av, "setBackgroundResource", fill(t.optString("svc")));
        v.setTextViewText(R.id.c_name, nm);
        v.setTextViewText(R.id.c_kind, t.optString("kind", ""));
        v.setInt(R.id.c_kind, "setBackgroundResource", fill(t.optString("svc")));
        JSONArray T = t.optJSONArray("tiles");
        for (int i = 0; i < 4; i++) {
            JSONObject x = T == null ? null : T.optJSONObject(i);
            if (x == null) { v.setViewVisibility(TL[i], View.INVISIBLE); continue; }
            v.setViewVisibility(TL[i], View.VISIBLE);
            v.setTextViewText(LL[i], x.optString("l"));
            v.setTextViewText(VL[i], show ? x.optString("v") : "••");
            v.setTextColor(VL[i], show ? col : 0x4D1F1B16);
            v.setTextViewText(SL[i], show ? x.optString("s") : "");
        }
        JSONObject nx = t.optJSONObject("next");
        if (show && nx != null && !nx.optString("d").isEmpty()) {
            v.setViewVisibility(R.id.c_next, View.VISIBLE);
            v.setTextViewText(R.id.c_next, dday(nx.optString("d")) + "  " + nx.optString("t"));
        } else v.setViewVisibility(R.id.c_next, View.GONE);
        if (!show) { v.setViewVisibility(R.id.c_empty, View.VISIBLE); v.setTextViewText(R.id.c_empty, "길게 눌러 「숫자 보이기」"); }
        v.setOnClickPendingIntent(R.id.w_root, openTarget(c, t.optString("svc"), t.optString("id"), id * 10 + 6));
        m.updateAppWidget(id, v);
    }

    static int fill(String svc) {
        switch (svc == null ? "" : svc) { case "pet": return R.drawable.w_fill_care_pet; case "baby": return R.drawable.w_fill_baby; case "senior": return R.drawable.w_fill_senior; default: return R.drawable.w_fill_seal; }
    }

    static PendingIntent openTarget(Context c, String svc, String tid, int req) {
        Uri u = new Uri.Builder().scheme("galog").authority("go").path("t").appendQueryParameter("s", svc == null ? "" : svc).appendQueryParameter("i", tid == null ? "" : tid).build();
        Intent i = new Intent(Intent.ACTION_VIEW, u, c, MainActivity.class);
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        return PendingIntent.getActivity(c, req, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    static String dday(String ymd) {
        try {
            String[] p = ymd.substring(0, 10).split("-");
            Calendar a = Calendar.getInstance(); a.set(Calendar.HOUR_OF_DAY, 12); a.set(Calendar.MINUTE, 0); a.set(Calendar.SECOND, 0); a.set(Calendar.MILLISECOND, 0);
            Calendar b = (Calendar) a.clone(); b.set(Integer.parseInt(p[0]), Integer.parseInt(p[1]) - 1, Integer.parseInt(p[2]));
            long n = Math.round((b.getTimeInMillis() - a.getTimeInMillis()) / 86400000.0);
            return n == 0 ? "오늘" : n > 0 ? "D-" + n : "지남";
        } catch (Exception e) { return ""; }
    }
}
