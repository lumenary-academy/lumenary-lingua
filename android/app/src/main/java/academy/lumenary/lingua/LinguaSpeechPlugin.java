package academy.lumenary.lingua;

import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.speech.tts.Voice;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Reads a word or phrase aloud with the device's own text-to-speech: {@code <Say>} in the lessons,
 * through the speechSynthesis stand-in in mobile/shell/app.js (Android's WebView has no speech
 * synthesis of its own). Nothing is sent anywhere by this app.
 */
@CapacitorPlugin(name = "LinguaSpeech")
public class LinguaSpeechPlugin extends Plugin {

    private TextToSpeech tts;
    /** Whether the engine started (true), failed to (false), or has not answered yet (null). */
    private Boolean ready = null;
    private final List<Runnable> queued = new ArrayList<>();
    /** The call waiting for each utterance to finish. */
    private final Map<String, PluginCall> waiting = new ConcurrentHashMap<>();

    @Override
    public void load() {
        tts = new TextToSpeech(getContext(), (status) -> {
            List<Runnable> run;
            synchronized (queued) {
                ready = status == TextToSpeech.SUCCESS;
                run = new ArrayList<>(queued);
                queued.clear();
            }
            for (Runnable r : run) {
                r.run();
            }
        });
        tts.setOnUtteranceProgressListener(
            new UtteranceProgressListener() {
                @Override
                public void onStart(String id) {}

                @Override
                public void onDone(String id) {
                    finish(id);
                }

                @Override
                @Deprecated
                public void onError(String id) {
                    finish(id);
                }

                @Override
                public void onStop(String id, boolean interrupted) {
                    finish(id);
                }
            }
        );
    }

    @PluginMethod
    public void speak(PluginCall call) {
        String text = call.getString("text", "");
        String lang = call.getString("lang", "en");
        float rate = call.getFloat("rate", 1f);
        float pitch = call.getFloat("pitch", 1f);
        whenReady(() -> {
            if (!Boolean.TRUE.equals(ready)) {
                call.reject("Text-to-speech is not available on this device.");
                return;
            }
            if (text.isEmpty()) {
                call.resolve();
                return;
            }
            int language = tts.setLanguage(Locale.forLanguageTag(lang));
            if (language == TextToSpeech.LANG_MISSING_DATA || language == TextToSpeech.LANG_NOT_SUPPORTED) {
                call.reject("No voice for " + lang + " on this device.");
                return;
            }
            tts.setSpeechRate(rate);
            tts.setPitch(pitch);
            String id = UUID.randomUUID().toString();
            waiting.put(id, call);
            if (tts.speak(text, TextToSpeech.QUEUE_FLUSH, null, id) != TextToSpeech.SUCCESS) {
                waiting.remove(id);
                call.reject("Could not read the text aloud.");
            }
        });
    }

    @PluginMethod
    public void stop(PluginCall call) {
        if (tts != null) {
            tts.stop();
        }
        call.resolve();
    }

    @PluginMethod
    public void getVoices(PluginCall call) {
        whenReady(() -> {
            JSArray list = new JSArray();
            Set<Voice> voices = null;
            if (Boolean.TRUE.equals(ready)) {
                try {
                    voices = tts.getVoices();
                } catch (RuntimeException e) {
                    voices = null;
                }
            }
            if (voices != null) {
                for (Voice voice : voices) {
                    JSObject v = new JSObject();
                    v.put("name", voice.getName());
                    v.put("lang", voice.getLocale().toLanguageTag());
                    list.put(v);
                }
            }
            JSObject result = new JSObject();
            result.put("voices", list);
            call.resolve(result);
        });
    }

    @Override
    protected void handleOnDestroy() {
        if (tts != null) {
            tts.shutdown();
        }
        super.handleOnDestroy();
    }

    private void whenReady(Runnable r) {
        synchronized (queued) {
            if (ready == null) {
                queued.add(r);
                return;
            }
        }
        r.run();
    }

    private void finish(String id) {
        PluginCall call = waiting.remove(id);
        if (call != null) {
            call.resolve();
        }
    }
}
