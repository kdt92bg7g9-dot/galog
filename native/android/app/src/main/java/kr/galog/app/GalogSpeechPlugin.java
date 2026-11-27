package kr.galog.app;

import android.Manifest;
import android.content.Intent;
import android.os.Bundle;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;

import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

import java.util.ArrayList;

/**
 * 말로 기록(2026-11-27 — datasmith-voice.js 가 부름).
 * 마이크 단추를 누른 동안만 휴대폰의 음성 인식(SpeechRecognizer)으로 말을 글자로 바꿔 화면에 넘김.
 * 가록은 말소리를 받거나 저장하지 않음(처리방침 「말로 적기」). 저장은 화면에서 이용자가 확인한 뒤에만.
 */
@CapacitorPlugin(name = "GalogSpeech", permissions = { @Permission(alias = "mic", strings = { Manifest.permission.RECORD_AUDIO }) })
public class GalogSpeechPlugin extends Plugin {
    private SpeechRecognizer sr;
    private String last = "";

    @PluginMethod
    public void available(PluginCall call) {
        JSObject r = new JSObject();
        r.put("available", SpeechRecognizer.isRecognitionAvailable(getContext()));
        call.resolve(r);
    }

    @PluginMethod
    public void start(PluginCall call) {
        if (getPermissionState("mic") != PermissionState.GRANTED) { requestPermissionForAlias("mic", call, "micDone"); return; }
        begin(call);
    }

    @PermissionCallback
    private void micDone(PluginCall call) {
        if (getPermissionState("mic") == PermissionState.GRANTED) begin(call); else call.reject("not-allowed");
    }

    private void emit(String ev, String key, String val) { JSObject o = new JSObject(); o.put(key, val); notifyListeners(ev, o); }

    private void begin(final PluginCall call) {
        final String lang = call.getString("lang", "ko-KR");
        getActivity().runOnUiThread(() -> {
            try {
                if (!SpeechRecognizer.isRecognitionAvailable(getContext())) { call.reject("unavailable"); return; }
                if (sr != null) { sr.destroy(); sr = null; }
                last = "";
                sr = SpeechRecognizer.createSpeechRecognizer(getContext());
                sr.setRecognitionListener(new RecognitionListener() {
                    @Override public void onReadyForSpeech(Bundle b) {}
                    @Override public void onBeginningOfSpeech() {}
                    @Override public void onRmsChanged(float v) {}
                    @Override public void onBufferReceived(byte[] b) {}
                    @Override public void onEndOfSpeech() {}
                    @Override public void onEvent(int t, Bundle b) {}
                    @Override public void onPartialResults(Bundle b) {
                        ArrayList<String> l = b.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
                        if (l != null && !l.isEmpty() && l.get(0) != null && !l.get(0).isEmpty()) { last = l.get(0); emit("partial", "text", last); }
                    }
                    @Override public void onResults(Bundle b) {
                        ArrayList<String> l = b.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
                        if (l != null && !l.isEmpty() && l.get(0) != null) last = l.get(0);
                        emit("final", "text", last);
                        done();
                    }
                    @Override public void onError(int e) {
                        String c = e == SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS ? "not-allowed"
                            : (e == SpeechRecognizer.ERROR_NETWORK || e == SpeechRecognizer.ERROR_NETWORK_TIMEOUT) ? "network"
                            : (e == SpeechRecognizer.ERROR_NO_MATCH || e == SpeechRecognizer.ERROR_SPEECH_TIMEOUT) ? "no-speech" : "error";
                        if (!last.isEmpty() && !"not-allowed".equals(c)) emit("final", "text", last); else emit("error", "code", c);
                        done();
                    }
                });
                Intent i = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
                i.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
                i.putExtra(RecognizerIntent.EXTRA_LANGUAGE, lang);
                i.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true);
                i.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1);
                sr.startListening(i);
                call.resolve();
            } catch (Exception ex) {
                call.reject("start");
            }
        });
    }

    @PluginMethod
    public void stop(final PluginCall call) {
        getActivity().runOnUiThread(() -> { if (sr != null) sr.stopListening(); call.resolve(); });
    }

    private void done() {
        getActivity().runOnUiThread(() -> { if (sr != null) { sr.destroy(); sr = null; } });
    }
}
