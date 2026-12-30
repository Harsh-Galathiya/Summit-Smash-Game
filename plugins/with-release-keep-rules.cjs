const fs = require("fs");
const path = require("path");
const { withDangerousMod } = require("expo/config-plugins");

const mark = "# expo-gl (plugins/with-release-keep-rules.cjs)";
/**
 * Release builds remove and rename code that looks unused. Expo's 3D canvas is created by reflection and its C++ part
 * calls Java methods by name, but the package brings no rules of its own. Without this the released game closes at the start.
 */
const rules = `${mark}
-keep class expo.modules.gl.** { *; }
`;

module.exports = function withReleaseKeepRules(config) {
  return withDangerousMod(config, ["android", (result) => {
    const file = path.join(result.modRequest.platformProjectRoot, "app", "proguard-rules.pro");
    const text = fs.readFileSync(file, "utf8");
    if (!text.includes(mark)) fs.writeFileSync(file, `${text.trimEnd()}\n\n${rules}`);
    return result;
  }]);
};
