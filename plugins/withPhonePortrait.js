/**
 * Phones held upright, tablets free to turn.
 *
 * Expo's `orientation` is one value for both platforms and writes only the
 * iPhone's list, so this sets them apart:
 *   iOS     — the iPhone may only be portrait; the iPad may face any way
 *             (iPadOS expects it, for split view and Stage Manager).
 *   Android — the manifest can't tell a phone from a tablet, so it leaves
 *             the activity free (`orientation: "default"`) and the app locks
 *             phones upright as it starts: src/utils/orientation.ts.
 */
const { withInfoPlist } = require('expo/config-plugins');

const PORTRAIT = ['UIInterfaceOrientationPortrait'];
const ANY = [
  'UIInterfaceOrientationPortrait',
  'UIInterfaceOrientationPortraitUpsideDown',
  'UIInterfaceOrientationLandscapeLeft',
  'UIInterfaceOrientationLandscapeRight',
];

module.exports = function withPhonePortrait(config) {
  return withInfoPlist(config, (c) => {
    c.modResults.UISupportedInterfaceOrientations = PORTRAIT;
    c.modResults['UISupportedInterfaceOrientations~ipad'] = ANY;
    return c;
  });
};
