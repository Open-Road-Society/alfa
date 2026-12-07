/**
 * app.json, plus one switch: ORS_TABLET=1 builds with iPad support on, for
 * trying the tablet layout locally —
 *
 *   ORS_TABLET=1 npx expo prebuild -p ios
 *   npx expo run:ios -d "iPad Pro 11-inch (M5)"
 *
 * Store builds don't set it, so they stay iPhone-only until app.json's
 * ios.supportsTablet is turned on for real. Shipping iPad support can't
 * easily be taken back, so that's a deliberate edit, not an env var on EAS.
 */
module.exports = ({ config }) => ({
  ...config,
  ios: {
    ...config.ios,
    supportsTablet: process.env.ORS_TABLET === '1' || !!config.ios?.supportsTablet,
  },
});
