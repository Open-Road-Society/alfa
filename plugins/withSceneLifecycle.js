/**
 * The UIKit scene life cycle, which the iOS 27 SDK requires.
 *
 * An app built against that SDK without a scene manifest dies at launch:
 * "UIScene life cycle is required for apps built with this SDK". Expo 57
 * ships the scene delegate (`ExpoAppSceneDelegate`, in the `expo` package),
 * but prebuild's template still generates the old window-in-the-app-delegate
 * setup and nothing switches the new one on. So this does it, on every
 * prebuild, since `ios/` is generated and hand edits there don't survive:
 *
 *   Info.plist   — declares one window scene, run by EXExpoAppSceneDelegate
 *                  (the class's Objective-C name, which is what UIKit looks up).
 *   AppDelegate  — still creates the React Native factory, but no longer a
 *                  window: the scene delegate makes the window from its scene
 *                  and starts React Native in it. The app delegate conforms to
 *                  ExpoReactNativeFactoryProvider so the scene delegate can
 *                  find that factory.
 *
 * If the template changes shape so the AppDelegate edit can't be made, this
 * throws rather than quietly building an app that crashes at launch. Once
 * Expo's template adopts scenes itself, delete this plugin.
 */
const { withInfoPlist, withAppDelegate } = require('expo/config-plugins');

const SCENE_MANIFEST = {
  UIApplicationSupportsMultipleScenes: false,
  UISceneConfigurations: {
    UIWindowSceneSessionRoleApplication: [
      {
        UISceneConfigurationName: 'Default Configuration',
        UISceneDelegateClassName: 'EXExpoAppSceneDelegate',
      },
    ],
  },
};

const CLASS_LINE = /class AppDelegate: ExpoAppDelegate \{/;
const PROVIDER_LINE = 'class AppDelegate: ExpoAppDelegate, ExpoReactNativeFactoryProvider {';
// The template's own window and start — the scene delegate does both now.
const WINDOW_START = /\n#if os\(iOS\) \|\| os\(tvOS\)\n\s*window = UIWindow\(frame: UIScreen\.main\.bounds\)\n\s*factory\.startReactNative\([\s\S]*?\)\n#endif\n/;

function adoptScenes(contents) {
  if (contents.includes('ExpoReactNativeFactoryProvider')) return contents;
  if (!CLASS_LINE.test(contents) || !WINDOW_START.test(contents)) {
    throw new Error(
      'withSceneLifecycle: AppDelegate.swift is not the shape this plugin expects. ' +
        'Update plugins/withSceneLifecycle.js, or the app will crash at launch on iOS 27.',
    );
  }
  return contents
    .replace(CLASS_LINE, PROVIDER_LINE)
    .replace(WINDOW_START, '\n    // The window and React Native start in the scene delegate — plugins/withSceneLifecycle.js.\n');
}

module.exports = function withSceneLifecycle(config) {
  config = withInfoPlist(config, (c) => {
    c.modResults.UIApplicationSceneManifest = SCENE_MANIFEST;
    return c;
  });
  return withAppDelegate(config, (c) => {
    if (c.modResults.language !== 'swift') {
      throw new Error('withSceneLifecycle: expected a Swift AppDelegate.');
    }
    c.modResults.contents = adoptScenes(c.modResults.contents);
    return c;
  });
};
