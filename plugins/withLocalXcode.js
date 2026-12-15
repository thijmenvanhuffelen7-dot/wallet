// Config plugin zodat `npx expo prebuild` een ios/-map oplevert die direct vanuit Xcode bouwt.
// - Zet het absolute pad van Node in ios/.xcode.env.local (Xcode laadt je shellprofiel niet, dus
//   Homebrew/nvm-Node wordt anders niet gevonden).
// - Schakelt Sentry-uploads uit zolang er geen SENTRY_AUTH_TOKEN is (anders faalt een Release-build).
// - ORBIT_IOS_BUNDLE_ID=...   eigen bundle identifier (als app.orbit.wallet al bezet is bij Apple).
// - ORBIT_APPLE_PERSONAL_TEAM=1  haalt Sign in with Apple en push uit de entitlements, want een gratis
//   Apple-account (Personal Team) kan die niet ondertekenen. Inloggen met Apple en pushberichten werken dan niet.
const fs = require('fs');
const path = require('path');
const { withDangerousMod, withEntitlementsPlist, withXcodeProject } = require('expo/config-plugins');

const sentryUpload = () => !!process.env.SENTRY_AUTH_TOKEN;

module.exports = function withLocalXcode(config) {
  if (process.env.ORBIT_IOS_BUNDLE_ID) {
    config.ios = { ...config.ios, bundleIdentifier: process.env.ORBIT_IOS_BUNDLE_ID };
  }
  if (process.env.ORBIT_APPLE_PERSONAL_TEAM === '1') {
    config.ios = { ...config.ios, usesAppleSignIn: false };
    config = withEntitlementsPlist(config, (c) => {
      delete c.modResults['com.apple.developer.applesignin'];
      delete c.modResults['aps-environment'];
      return c;
    });
  }

  config = withXcodeProject(config, (c) => {
    if (sentryUpload()) return c;
    const configs = c.modResults.pbxXCBuildConfigurationSection();
    for (const key of Object.keys(configs)) {
      const bs = configs[key].buildSettings;
      if (bs) bs.SENTRY_DISABLE_AUTO_UPLOAD = 'true';
    }
    return c;
  });

  return withDangerousMod(config, [
    'ios',
    (c) => {
      const lines = [
        '# Gegenereerd door plugins/withLocalXcode.js bij `expo prebuild`. Niet in git.',
        `export NODE_BINARY="${process.execPath}"`,
      ];
      if (!sentryUpload()) lines.push('export SENTRY_DISABLE_AUTO_UPLOAD=true');
      fs.writeFileSync(path.join(c.modRequest.platformProjectRoot, '.xcode.env.local'), lines.join('\n') + '\n');
      return c;
    },
  ]);
};
