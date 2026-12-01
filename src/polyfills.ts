import { Buffer } from 'buffer';

// @solana/web3.js en @solana/spl-token verwachten een globale Buffer.
if (typeof (globalThis as { Buffer?: unknown }).Buffer === 'undefined') {
  (globalThis as unknown as { Buffer: typeof Buffer }).Buffer = Buffer;
}

// Privy's WebCrypto-polyfill gebruikt react-native-quick-crypto (native module).
// Alleen laden als Privy aan staat, zodat de demo-modus ook in Expo Go draait.
if (process.env.EXPO_PUBLIC_PRIVY_APP_ID) {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require('@privy-io/expo/polyfills');
}
