package kr.galog.app;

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
        if (svc == null || json == null || json.length() > 20000 || !(svc.equals("ledger") || svc.equals("pet") || svc.equals("baby") || svc.equals("senior"))) {
            call.reject("bad");
            return;
        }
        WidgetData.prefs(getContext()).edit().putString("snap." + svc, json).apply();
        WidgetData.refreshAll(getContext());
        call.resolve();
    }
}
