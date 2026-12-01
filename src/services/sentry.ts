import * as Sentry from '@sentry/react-native';
import Constants from 'expo-constants';

/** Crash reporting: on only when EXPO_PUBLIC_SENTRY_DSN is set at build time */
const dsn = process.env.EXPO_PUBLIC_SENTRY_DSN;
export const sentryEnabled = !!dsn && !__DEV__;

if (sentryEnabled) {
  Sentry.init({
    dsn,
    release: Constants.expoConfig?.version,
    environment: (Constants.expoConfig?.extra?.apiUrl as string | undefined)?.includes('onrender.com') ? 'demo' : 'production',
    // Never attach personal data, request bodies or screenshots
    sendDefaultPii: false,
    attachScreenshot: false,
    tracesSampleRate: 0,
  });
}

/** Wrap the root component so render crashes are reported (a no-op without a DSN) */
export const withCrashReporting = (Root: () => React.JSX.Element) =>
  (sentryEnabled ? Sentry.wrap(Root) : Root);
