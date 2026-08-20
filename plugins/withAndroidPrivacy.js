const { AndroidConfig, withAndroidManifest } = require('expo/config-plugins');

/**
 * Keeps the Android task out of Recents and disables OS backups.
 * Applied by Expo Prebuild / EAS Build; it cannot affect Expo Go.
 */
module.exports = function withAndroidPrivacy(config) {
  return withAndroidManifest(config, (mod) => {
    const application = AndroidConfig.Manifest.getMainApplicationOrThrow(mod.modResults);
    const mainActivity = AndroidConfig.Manifest.getMainActivityOrThrow(mod.modResults);

    application.$['android:allowBackup'] = 'false';
    application.$['android:fullBackupContent'] = 'false';
    application.$['android:usesCleartextTraffic'] = 'false';
    mainActivity.$['android:excludeFromRecents'] = 'true';

    return mod;
  });
};
