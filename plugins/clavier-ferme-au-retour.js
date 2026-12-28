const { AndroidConfig, withAndroidManifest } = require('expo/config-plugins');

const MODE = 'android:windowSoftInputMode';

/**
 * Android rouvre de lui-même le clavier quand un champ a encore le focus au retour dans l'app.
 * `stateAlwaysHidden` l'en empêche. La façon dont l'écran fait place au clavier (`adjust…`) ne change pas.
 */
module.exports = (config) =>
  withAndroidManifest(config, (mod) => {
    const activity = AndroidConfig.Manifest.getMainActivityOrThrow(mod.modResults);
    const adjust = (activity.$[MODE] ?? 'adjustResize').split('|').filter((x) => !x.startsWith('state'));
    activity.$[MODE] = ['stateAlwaysHidden', ...adjust].join('|');
    return mod;
  });
