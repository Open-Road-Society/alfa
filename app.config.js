/**
 * app.json, plus two local-only switches.
 *
 * ORS_TABLET=1 builds with iPad support on, for trying the tablet layout
 * locally —
 *
 *   ORS_TABLET=1 npx expo prebuild -p ios
 *   npx expo run:ios -d "iPad Pro 11-inch (M5)"
 *
 * Store builds don't set it, so they stay iPhone-only until app.json's
 * ios.supportsTablet is turned on for real. Shipping iPad support can't
 * easily be taken back, so that's a deliberate edit, not an env var on EAS.
 *
 * ORS_LOCAL=1 builds without anything that needs the paid Apple team, for a
 * dev who isn't on it. Expo makes even simulator builds code-sign when Sign in
 * with Apple or associated domains are in the entitlements, so without this a
 * Mac with no team certificate fails with "No code signing certificates".
 *
 *   ORS_LOCAL=1 npx expo prebuild -p ios --clean
 *   yarn dev -d "iPhone 17 Pro"     # simulator: no Apple ID needed
 *   yarn dev --device               # own iPhone, signed with a free Personal Team
 *
 * It drops push, Sign in with Apple and associated domains (universal links),
 * and swaps the bundle id for a per-user one (the real id belongs to the paid
 * team; a Personal Team needs its own). Google sign-in is tied to the real
 * bundle id, so expect it to fail too. Optional: ORS_BUNDLE_ID to pick the id,
 * ORS_TEAM_ID to set the signing team (else pick it in Xcode once).
 * The flag only matters at prebuild: rerun prebuild --clean without it to go
 * back to a normal build.
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { withFinalizedMod } = require('expo/config-plugins');

const LOCAL_ONLY_PLUGINS = ['expo-notifications', 'expo-apple-authentication'];

// Expo re-applies some installed packages' plugins on its own (push, Apple
// sign-in), so empty the generated .entitlements once every other mod has run.
const withNoEntitlements = (config) =>
  withFinalizedMod(config, [
    'ios',
    (cfg) => {
      const dir = path.join(cfg.modRequest.platformProjectRoot, cfg.modRequest.projectName);
      for (const f of fs.readdirSync(dir).filter((f) => f.endsWith('.entitlements'))) {
        fs.writeFileSync(
          path.join(dir, f),
          '<?xml version="1.0" encoding="UTF-8"?>\n' +
            '<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">\n' +
            '<plist version="1.0">\n<dict/>\n</plist>\n',
        );
      }
      return cfg;
    },
  ]);

function localBuild(config) {
  const user = os.userInfo().username.toLowerCase().replace(/[^a-z0-9-]/g, '');
  const { associatedDomains, entitlements, ...ios } = config.ios ?? {};
  return {
    ...config,
    plugins: [
      ...(config.plugins ?? []).filter(
        (p) => !LOCAL_ONLY_PLUGINS.includes(Array.isArray(p) ? p[0] : p),
      ),
      withNoEntitlements,
    ],
    ios: {
      ...ios,
      bundleIdentifier: process.env.ORS_BUNDLE_ID || `${ios.bundleIdentifier}.local.${user}`,
      usesAppleSignIn: false,
      ...(process.env.ORS_TEAM_ID ? { appleTeamId: process.env.ORS_TEAM_ID } : {}),
    },
  };
}

module.exports = ({ config }) => {
  const base = {
    ...config,
    ios: {
      ...config.ios,
      supportsTablet: process.env.ORS_TABLET === '1' || !!config.ios?.supportsTablet,
    },
  };
  return process.env.ORS_LOCAL === '1' ? localBuild(base) : base;
};
