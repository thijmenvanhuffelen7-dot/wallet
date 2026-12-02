// Foutmonitoring met Sentry. Alleen actief als EXPO_PUBLIC_SENTRY_DSN gezet is.
// Privacy: geen IP/e-mail (sendDefaultPii uit), geen request-bodies, wallet-adressen worden ingekort.
import * as Sentry from '@sentry/react-native';
import { config } from './config';

const ADDRESS = /[1-9A-HJ-NP-Za-km-z]{32,44}/g;
const scrub = (s?: string) => s?.replace(ADDRESS, (a) => `${a.slice(0, 4)}…${a.slice(-4)}`);

export const sentryEnabled = config.sentryDsn.length > 0;

if (sentryEnabled) {
  Sentry.init({
    dsn: config.sentryDsn,
    environment: config.cluster === 'mainnet-beta' ? 'production' : 'devnet',
    sendDefaultPii: false,
    tracesSampleRate: 0.1,
    beforeSend(event) {
      if (event.message) event.message = scrub(event.message);
      event.exception?.values?.forEach((v) => (v.value = scrub(v.value)));
      if (event.request) delete event.request.data;
      delete event.user;
      return event;
    },
    beforeBreadcrumb(b) {
      if (b.message) b.message = scrub(b.message);
      if (b.data?.url) b.data.url = scrub(String(b.data.url));
      return b;
    },
  });
}

/** Onverwachte fouten melden (geen gebruikersfouten zoals "onvoldoende saldo"). */
export function reportError(error: unknown, context?: Record<string, string>) {
  if (!sentryEnabled) return;
  Sentry.captureException(error, context ? { tags: context } : undefined);
}

export { Sentry };
