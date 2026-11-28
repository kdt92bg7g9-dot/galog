package kr.galog.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.widget.RemoteViews;

import org.json.JSONArray;
import org.json.JSONObject;

import java.text.NumberFormat;
import java.util.Locale;

/**
 * 가록 홈 화면 위젯 공통(2026-11-25 대표 확정 디자인 — 프로젝트 문서 widget-plan, 아이폰 GalogWidget.swift 와 같은 내용).
 * · 위젯 3가지: ① 바로 기록 ③ 오늘 한눈에 ④ 다가오는 일 (안드로이드 휴대폰에는 잠금 화면 위젯이 없음)
 * · 위젯마다 가계부 · 반려동물 · 육아를 고름(놓을 때 고르는 창, 길게 눌러 다시 고르기).
 * · 숫자는 앱이 화면을 그릴 때 이 앱 전용 저장 공간에 남긴 요약만 읽음 — 서버로 보내지 않음. 처음에는 숨김.
 */
public final class WidgetData {
    private WidgetData() {}

    static final int INK = 0xFF1F1B16, MID = 0xFF6B6B6E, PAPER = 0xFFF9F6F1, SEAL = 0xFFA8432F;
    static final int LEDGER = 0xFFA8432F, PET = 0xFF3C5A73, BABY = 0xFF8C4A5E, SENIOR = 0xFF5E7A4C, CAL = 0xFF3F4F86;   // 2026-11-29 새 위젯 — 앱과 같은 색

    static SharedPreferences prefs(Context c) { return c.getSharedPreferences("galog_widget", Context.MODE_PRIVATE); }

    /** 서비스: all(처음 모양) · ledger · pet · baby · senior(부모님, 2026-11-27) */
    static String svc(Context c, int id, String def) { return prefs(c).getString("w" + id + ".svc", def); }
    static boolean show(Context c, int id) { return prefs(c).getBoolean("w" + id + ".show", false); }
    static void setConf(Context c, int id, String svc, boolean show) { prefs(c).edit().putString("w" + id + ".svc", svc).putBoolean("w" + id + ".show", show).apply(); }
    static void clear(Context c, int id) { prefs(c).edit().remove("w" + id + ".svc").remove("w" + id + ".show").apply(); }

    static JSONObject snap(Context c, String svc) {
        String s = prefs(c).getString("snap." + svc, null);
        if (s == null) return null;
        try { return new JSONObject(s); } catch (Exception e) { return null; }
    }

    static String name(String svc) {
        switch (svc) { case "ledger": return "가계부"; case "pet": return "반려동물"; case "baby": return "육아"; case "senior": return "부모님"; default: return "바로 기록"; }
    }
    static int color(String svc) {
        switch (svc) { case "ledger": return LEDGER; case "pet": return PET; case "baby": return BABY; case "senior": return SENIOR; default: return SEAL; }
    }
    static int fillRes(int color) {
        if (color == LEDGER) return R.drawable.w_fill_ledger;
        if (color == PET) return R.drawable.w_fill_pet;
        if (color == BABY) return R.drawable.w_fill_baby;
        if (color == SENIOR) return R.drawable.w_fill_senior;
        if (color == CAL) return R.drawable.w_fill_cal;
        return R.drawable.w_fill_seal;
    }
    static String home(String svc) { return "pet".equals(svc) ? "pet" : "baby".equals(svc) ? "baby" : "senior".equals(svc) ? "senior" : "ledger"; }

    /** 기록 단추 3개: {열쇠, 이름, 그림, 색} */
    static Object[][] acts(String svc) {
        switch (svc) {
            case "ledger": return new Object[][]{{"plus", "직접 기록", R.drawable.w_ic_pen, SEAL}, {"expense", "지출 기록", R.drawable.w_ic_won, LEDGER}, {"income", "수입 기록", R.drawable.w_ic_in, LEDGER}};
            case "pet": return new Object[][]{{"walk", "산책 기록", R.drawable.w_ic_paw, PET}, {"food", "밥 기록", R.drawable.w_ic_bowl, PET}, {"poop", "대변 기록", R.drawable.w_ic_dot, PET}};
            case "baby": return new Object[][]{{"feed", "수유 기록", R.drawable.w_ic_bottle, BABY}, {"diaper", "기저귀", R.drawable.w_ic_drop, BABY}, {"sleep", "수면 기록", R.drawable.w_ic_moon, BABY}};
            case "senior": return new Object[][]{{"med", "복약 체크", R.drawable.w_ic_pill, SENIOR}, {"bp", "혈압 기록", R.drawable.w_ic_heart, SENIOR}, {"clinic", "병원 일정", R.drawable.w_ic_cal, SENIOR}};
            default: return new Object[][]{{"plus", "직접 기록", R.drawable.w_ic_pen, SEAL}, {"voice", "말로 기록", R.drawable.w_ic_mic, SEAL}, {"walk", "산책 기록", R.drawable.w_ic_paw, PET}};
        }
    }

    /** 위젯 · 바로가기 열쇠 → 가록 화면 주소(아이폰 SceneDelegate GalogLink 와 같은 표) */
    static String webUrl(String key) {
        if (key == null) return null;
        String b = "https://galog.kr/kr";
        switch (key) {
            case "expense": return b + "/ledger/?add=expense";
            case "oneline": return b + "/ledger/?add=oneline";
            case "plus": return b + "/ledger/?add=plus";   // 위젯 「직접 기록」(2026-11-29) — 앱 아래 메뉴 ＋ 와 같은 창
            case "voice": return b + "/ledger/?add=voice";
            case "income": return b + "/ledger/?add=income";
            case "give": return b + "/ledger/?go=give";
            case "ledger": return b + "/ledger/";
            case "walk": return b + "/care/pet/?route=activity";
            case "food": return b + "/care/pet/?add=food";
            case "poop": return b + "/care/pet/?add=poop";
            case "pet": return b + "/care/pet/";
            case "feed": return b + "/care/baby/?add=feed";
            case "diaper": return b + "/care/baby/?add=diaper";
            case "sleep": return b + "/care/baby/?add=sleep";
            case "baby": return b + "/care/baby/";
            case "med": return b + "/care/senior/?add=med";
            case "bp": return b + "/care/senior/?add=bp";
            case "clinic": return b + "/care/senior/?add=clinic";
            case "senior": return b + "/care/senior/";
            default: return null;
        }
    }

    static PendingIntent open(Context c, String key, int req) {
        Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse("galog://go/" + key), c, MainActivity.class);
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        return PendingIntent.getActivity(c, req, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    static String won(double v) { return NumberFormat.getIntegerInstance(Locale.KOREA).format(Math.round(v)); }

    static void head(RemoteViews v, String svc, int textColor) {
        v.setTextViewText(R.id.w_name, name(svc));
        v.setTextColor(R.id.w_name, textColor);
        v.setTextColor(R.id.w_ga, textColor);
        v.setInt(R.id.w_dot, "setColorFilter", textColor == 0xFFFFFFFF ? 0xFFFFFFFF : color(svc));
    }

    static JSONArray up(JSONObject s) { return s == null ? null : s.optJSONArray("up"); }

    /** 앱이 요약을 새로 남기면 모든 위젯을 다시 그림 */
    static void refreshAll(Context c) {
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        for (Class<?> k : new Class<?>[]{CareWidget.class, QuickWidget.class, TodayWidget.class, UpWidget.class, TodoWidget.class, SpendWidget.class}) {
            int[] ids = m.getAppWidgetIds(new ComponentName(c, k));
            if (ids == null || ids.length == 0) continue;
            Intent i = new Intent(AppWidgetManager.ACTION_APPWIDGET_UPDATE, null, c, k);
            i.putExtra(AppWidgetManager.EXTRA_APPWIDGET_IDS, ids);
            c.sendBroadcast(i);
        }
    }
}
