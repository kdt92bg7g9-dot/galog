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
        final String url = WidgetData.webUrl(u.getLastPathSegment());
        if (url == null || getBridge() == null || getBridge().getWebView() == null) return;
        getBridge().getWebView().post(() -> getBridge().getWebView().loadUrl(url));
    }
}
