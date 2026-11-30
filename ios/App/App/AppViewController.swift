import Capacitor
import Foundation

/// The app's one screen: Capacitor's web view, serving the bundled copy of the site the way its web host
/// does, with Lingua's own native plugin.
class AppViewController: CAPBridgeViewController {
    override func router() -> Router {
        StaticExportRouter()
    }

    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(LinguaSpeechPlugin())
        // Swipe from the edge to go back (or forward), as in Safari: the app has no back button.
        webView?.allowsBackForwardNavigationGestures = true
    }
}

/// Maps an address to a file of the static export (mobile/www, copied into the app as public/):
/// `/en/spanish/` (or `/en/spanish`) is `en/spanish/index.html`, a page that does not exist is
/// `404.html`, and anything with a file extension is that file. Capacitor's own router answers every
/// address without an extension with the root `index.html`, which suits a single-page app, not a site
/// of exported pages.
struct StaticExportRouter: Router {
    var basePath: String = ""

    func route(for path: String) -> String {
        let base = URL(fileURLWithPath: basePath, isDirectory: true).standardizedFileURL
        let notFound = base.appendingPathComponent("404.html").path
        let file = base.appendingPathComponent(path).standardizedFileURL
        // Nothing outside the bundled site.
        guard file.path == base.path || file.path.hasPrefix(base.path + "/") else {
            return notFound
        }
        if !file.pathExtension.isEmpty {
            return file.path
        }
        let page = file.appendingPathComponent("index.html").path
        return FileManager.default.fileExists(atPath: page) ? page : notFound
    }
}
