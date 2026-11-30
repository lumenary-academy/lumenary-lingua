package academy.lumenary.lingua;

import android.net.Uri;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import com.getcapacitor.Bridge;
import com.getcapacitor.BridgeWebViewClient;
import java.io.IOException;
import java.io.InputStream;
import java.util.Map;

/**
 * Capacitor's web view client, serving the bundled copy of the site (mobile/www, packaged as the
 * "public" assets) the way its web host does: "/en/spanish/" (or "/en/spanish") is
 * en/spanish/index.html, and a page that does not exist is 404.html. Capacitor's own server answers
 * every address without a file extension with the root index.html, which suits a single-page app, not
 * a site of exported pages. Files, and the root itself, are left to Capacitor.
 */
public class StaticExportWebViewClient extends BridgeWebViewClient {

    private final Bridge bridge;

    public StaticExportWebViewClient(Bridge bridge) {
        super(bridge);
        this.bridge = bridge;
    }

    @Override
    public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
        Uri url = request.getUrl();
        String page = bridge.getHost().equalsIgnoreCase(url.getHost()) ? pageFile(url.getPath()) : null;
        if (page == null) {
            return super.shouldInterceptRequest(view, request);
        }
        return bridge.getLocalServer().shouldInterceptRequest(new Routed(request, url.buildUpon().path(page).build()));
    }

    /** The file behind a page's address, or null for the root and for any address with a file extension. */
    String pageFile(String path) {
        if (path == null || path.isEmpty() || path.equals("/")) {
            return null;
        }
        String dir = path.endsWith("/") ? path : path + "/";
        String last = dir.substring(dir.lastIndexOf('/', dir.length() - 2) + 1, dir.length() - 1);
        if (last.contains(".") && !last.equals("..")) {
            return null;
        }
        String file = dir + "index.html";
        return !dir.contains("/../") && exists("public" + file) ? file : "/404.html";
    }

    private boolean exists(String asset) {
        try (InputStream ignored = bridge.getContext().getAssets().open(asset)) {
            return true;
        } catch (IOException e) {
            return false;
        }
    }

    /** The same request, for another address on the same host. */
    private static final class Routed implements WebResourceRequest {

        private final WebResourceRequest original;
        private final Uri url;

        Routed(WebResourceRequest original, Uri url) {
            this.original = original;
            this.url = url;
        }

        @Override
        public Uri getUrl() {
            return url;
        }

        @Override
        public boolean isForMainFrame() {
            return original.isForMainFrame();
        }

        @Override
        public boolean isRedirect() {
            return original.isRedirect();
        }

        @Override
        public boolean hasGesture() {
            return original.hasGesture();
        }

        @Override
        public String getMethod() {
            return original.getMethod();
        }

        @Override
        public Map<String, String> getRequestHeaders() {
            return original.getRequestHeaders();
        }
    }
}
