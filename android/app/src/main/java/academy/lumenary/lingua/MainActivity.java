package academy.lumenary.lingua;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(LinguaSpeechPlugin.class);
        super.onCreate(savedInstanceState);
        // Pages of the bundled site at their own addresses (/en/spanish/), and the site's 404 page.
        bridge.setWebViewClient(new StaticExportWebViewClient(bridge));
    }
}
