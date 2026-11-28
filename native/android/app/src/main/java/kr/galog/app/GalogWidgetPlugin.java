package kr.galog.app;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * 홈 화면 위젯에 넘길 요약(2026-11-25 — datasmith-widget.js 가 부름).
 * 화면이 만든 숫자 · 날짜 요약(JSON)을 이 앱 전용 저장 공간에만 두고 위젯을 새로 그림. 서버로 보내지 않음.
 */
@CapacitorPlugin(name = "GalogWidget")
public class GalogWidgetPlugin extends Plugin {
    @PluginMethod
    public void save(PluginCall call) {
        String svc = call.getString("svc"), json = call.getString("json");
        if (svc == null || json == null || json.length() > 20000 || !(svc.equals("ledger") || svc.equals("pet") || svc.equals("baby") || svc.equals("senior") || svc.equals("care") || svc.equals("todo"))) {
            call.reject("bad");
            return;
        }
        WidgetData.prefs(getContext()).edit().putString("snap." + svc, json).apply();
        WidgetData.refreshAll(getContext());
        call.resolve();
    }

    /** 서버 알림(FCM)을 받을 준비가 됐는지(2026-11-27): 앱 파일에 Firebase 설정(google-services.json)이 들어간 판에서만 true — 없는 판에서 알림 등록을 부르면 앱이 멈추므로 화면이 먼저 물어봄 */
    @PluginMethod
    public void fcmReady(PluginCall call) {
        boolean ok = false;
        /* Firebase 는 알림 기능(플러그인) 안에만 들어 있어 앱 코드에서 바로 부를 수 없음 — 이름으로 찾아 부름(없으면 false) */
        try {
            Class<?> fa = Class.forName("com.google.firebase.FirebaseApp");
            Object list = fa.getMethod("getApps", android.content.Context.class).invoke(null, getContext());
            ok = list instanceof java.util.List && !((java.util.List<?>) list).isEmpty();
        } catch (Throwable t) { ok = false; }
        JSObject r = new JSObject(); r.put("ok", ok); call.resolve(r);
    }
}
