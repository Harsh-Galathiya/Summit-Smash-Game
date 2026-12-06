const { withAndroidManifest, AndroidConfig } = require("expo/config-plugins");

// Keep generated native projects reproducible after every Expo prebuild.
module.exports = function withLandscapeGame(config) {
  return withAndroidManifest(config, (result) => {
    const activity = AndroidConfig.Manifest.getMainActivityOrThrow(result.modResults);
    activity.$["android:screenOrientation"] = "sensorLandscape";
    return result;
  });
};
