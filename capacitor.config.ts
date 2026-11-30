import type { CapacitorConfig } from "@capacitor/cli";

/**
 * The Lumenary Lingua apps for iOS and Android (ios/ and android/). They carry the whole static site,
 * built from out/ into mobile/www by scripts/mobile-web.mjs, and work fully offline. See the README's
 * "Mobile apps" section.
 */
const config: CapacitorConfig = {
  appId: "academy.lumenary.lingua",
  appName: "Lumenary Lingua",
  webDir: "mobile/www",
  // The site's paper colour, behind the pages while they load.
  backgroundColor: "#faf7f0",
  ios: {
    // The pages handle the safe areas themselves (viewport-fit=cover and mobile/shell/app.css).
    contentInset: "never",
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 500,
      backgroundColor: "#172033",
      showSpinner: false,
    },
    SystemBars: {
      // Android: every bundled page asks for viewport-fit=cover and pads itself with env(safe-area-inset-*).
      insetsHandling: "css",
      initialViewportFitValueHint: "cover",
    },
  },
};

export default config;
