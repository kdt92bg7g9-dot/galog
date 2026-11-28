package kr.galog.app;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.graphics.Color;
import android.view.View;
import android.widget.RemoteViews;

import org.json.JSONArray;
import org.json.JSONObject;

/** 가록 위젯 「이번 달 지출」(2026-11-29 대표 「위젯 이걸로」) — 나 · 가족 가계부 중 하나(놓을 때 고름). 앱이 남긴 숫자만 읽음. 처음에는 가림 */
public class SpendWidget extends AppWidgetProvider {
    @Override public void onUpdate(Context c, AppWidgetManager m, int[] ids) { for (int id : ids) draw(c, m, id); }
    @Override public void onDeleted(Context c, int[] ids) { for (int id : ids) WidgetData.clear(c, id); }

    static JSONArray list(Context c) { JSONObject s = WidgetData.snap(c, "ledger"); return s == null ? null : s.optJSONArray("sp"); }

    static void draw(Context c, AppWidgetManager m, int id) {
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget_spend);
        v.setOnClickPendingIntent(R.id.w_root, WidgetData.open(c, "ledger", id * 10));
        JSONArray L = list(c);
        int idx = 0; try { idx = Integer.parseInt(WidgetData.svc(c, id, "1")) - 1; } catch (Exception e) { idx = 0; }
        JSONObject o = L == null || L.length() == 0 ? null : L.optJSONObject(Math.max(0, Math.min(idx, L.length() - 1)));
        int[] B = {R.id.s_b0, R.id.s_b1, R.id.s_b2, R.id.s_b3};
        for (int b : B) v.setViewVisibility(b, View.GONE);
        v.setTextViewText(R.id.s_name, "이번 달 지출 · " + (o == null ? "나" : o.optString("name", "나")));
        v.setViewVisibility(R.id.s_cmp, View.GONE);
        if (o == null) { v.setTextViewText(R.id.s_total, ""); v.setViewVisibility(R.id.s_cells, View.GONE); v.setTextViewText(R.id.s_name, "가록 앱의 가계부를 한 번 열면 숫자가 보입니다."); }
        else if (!WidgetData.show(c, id)) { v.setTextViewText(R.id.s_total, "••••••"); v.setTextColor(R.id.s_total, 0x591F1B16); v.setViewVisibility(R.id.s_cells, View.GONE); }
        else {
            double tot = o.optDouble("total", 0), prev = o.optDouble("prev", 0), inc = o.optDouble("inc", 0), td = o.optDouble("today", 0);
            v.setTextViewText(R.id.s_total, "₩" + WidgetData.won(tot));
            if (prev > 0 && tot > 0) {
                double df = tot - prev;
                v.setViewVisibility(R.id.s_cmp, View.VISIBLE);
                v.setTextViewText(R.id.s_cmp, (df >= 0 ? "↑ " : "↓ ") + "전월 대비 ₩" + WidgetData.won(Math.abs(df)));
                v.setTextColor(R.id.s_cmp, df >= 0 ? 0xFFB3261E : 0xFF2E6B46);
            }
            JSONArray P = o.optJSONArray("parts");
            if (P != null) for (int i = 0; i < Math.min(4, P.length()); i++) {
                JSONArray p = P.optJSONArray(i); if (p == null) continue;
                int col; try { col = Color.parseColor(p.optString(2, "#A8432F")); } catch (Exception e) { col = WidgetData.SEAL; }
                v.setViewVisibility(B[i], View.VISIBLE);
                v.setInt(B[i], "setBackgroundColor", col);
                // 막대 길이: 앱 위젯은 무게(weight)를 바꿀 수 없어 칸 수로 나눔 — 비중은 앱에서 자세히
            }
            v.setTextViewText(R.id.s_c0, "₩" + WidgetData.won(td));
            v.setTextViewText(R.id.s_c1, "₩" + WidgetData.won(inc)); v.setTextColor(R.id.s_c1, 0xFF2E6B46);
            v.setTextViewText(R.id.s_c2, (inc - tot < 0 ? "-₩" : "₩") + WidgetData.won(Math.abs(inc - tot)));
        }
        m.updateAppWidget(id, v);
    }
}
