const { withAndroidManifest } = require('expo/config-plugins');

/**
 * Enables Android cleartext HTTP traffic for local Wi-Fi (LAN) syncing with
 * ZPro Desktop (e.g. http://192.168.x.x:47831) on Android 9 through Android 16
 * release APK builds.
 */
module.exports = function withLanCleartext(config) {
  return withAndroidManifest(config, (modConfig) => {
    const app = modConfig.modResults.manifest.application?.[0];
    if (app && app.$) {
      app.$['android:usesCleartextTraffic'] = 'true';
    }
    return modConfig;
  });
};
