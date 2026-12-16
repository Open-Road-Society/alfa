/**
 * Keeps the Pods project openable: no two of its objects share an id.
 *
 * CocoaPods 1.17 numbers the Pods project's objects from a counter
 * (Pod::Project#generate_available_uuid_list, "46EB2E" + the count). Objects
 * added after the project is built, in the post-install hooks (React
 * Native's Swift package for react-native-iap's OpenIAP, build phases), can
 * get numbers already in use. The new object then replaces the old one: the
 * OpenIAP dependency took the project's own root id, a script phase its main
 * group's. Xcode calls the project "damaged" / "could not open", skips every
 * pod, and the app fails with "no such module 'Expo'". Which ids clash
 * shifts with the pod list, so it came and went with unrelated changes
 * (adding expo-glass-effect set it off).
 *
 * This has the generator skip any id the project already holds. ios/ is
 * generated, so the fix lives here (prebuild writes it into the Podfile),
 * not in ios/Podfile.
 *
 * Delete it once CocoaPods stops reusing ids.
 */
const { withDangerousMod } = require('expo/config-plugins');
const fs = require('fs');
const path = require('path');

const MARK = '# ORS: withPodUniqueIds';
const RUBY = `
${MARK} — see plugins/withPodUniqueIds.js.
module ORSPodUniqueIds
  def generate_available_uuid_list(count = 100)
    super
    # super moved the counter past these whether or not they're free, so
    # the next call (generate_uuid loops while none are left) starts beyond.
    @available_uuids.reject! { |u| objects_by_uuid.key?(u) }
  end
end
Pod::Project.prepend(ORSPodUniqueIds)
`;

module.exports = function withPodUniqueIds(config) {
  return withDangerousMod(config, ['ios', (c) => {
    const file = path.join(c.modRequest.platformProjectRoot, 'Podfile');
    let podfile = fs.readFileSync(file, 'utf8');
    if (!podfile.includes(MARK)) {
      // Before the target, once CocoaPods (and Pod::Project) is loaded.
      podfile = podfile.replace(/^(platform :ios.*)$/m, `$1\n${RUBY}`);
      if (!podfile.includes(MARK)) throw new Error('withPodUniqueIds: no `platform :ios` line in the Podfile');
      fs.writeFileSync(file, podfile);
    }
    return c;
  }]);
};
