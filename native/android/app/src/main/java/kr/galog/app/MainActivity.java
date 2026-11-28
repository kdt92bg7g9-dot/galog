package kr.galog.app;

import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(GalogWidgetPlugin.class);   // 홈 화면 위젯 요약(2026-11-25)
        registerPlugin(GalogSpeechPlugin.class);   // 말로 기록(2026-11-27)
        super.onCreate(savedInstanceState);
        openFromWidget(getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        openFromWidget(intent);
    }

    /** 위젯 · 바로가기가 여는 galog://go/… 를 가록 화면 주소로 바꿔 엶(아이폰 GalogLink 와 같은 표). 저장은 화면에서 이용자가 누름 */
    private void openFromWidget(Intent intent) {
        if (intent == null) return;
        Uri u = intent.getData();
        if (u == null || !"galog".equals(u.getScheme()) || !"go".equals(u.getHost())) return;
        final String url = "t".equals(u.getLastPathSegment()) ? targetUrl(u) : WidgetData.webUrl(u.getLastPathSegment());
        if (url == null || getBridge() == null || getBridge().getWebView() == null) return;
        getBridge().getWebView().post(() -> getBridge().getWebView().loadUrl(url));
    }

    /** 「돌봄 대상」 위젯(2026-11-28): galog://go/t?s=pet&i=<번호> → 그 대상 화면(아이폰 GalogLink.target 과 같음) */
    private static String targetUrl(Uri u) {
        String s = u.getQueryParameter("s"), i = u.getQueryParameter("i"), b = "https://galog.kr/kr";
        String path = "pet".equals(s) ? "pet" : "baby".equals(s) ? "baby" : "senior".equals(s) ? "senior" : null;
        if (path == null) return b + "/home/";
        String q = "pet".equals(s) ? "pet" : "baby".equals(s) ? "kid" : "p";
        return b + "/care/" + path + "/" + (i == null || i.isEmpty() ? "" : "?" + q + "=" + Uri.encode(i));
    }
}
