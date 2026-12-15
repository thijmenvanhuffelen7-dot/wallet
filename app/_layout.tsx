// Fonts per gewicht importeren: het hoofdpakket bundelt alle 18 varianten (~6 MB).
import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { Inter_700Bold } from '@expo-google-fonts/inter/700Bold';
import { Inter_800ExtraBold } from '@expo-google-fonts/inter/800ExtraBold';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { useFonts } from 'expo-font';
import { DarkTheme, Stack, ThemeProvider, type ErrorBoundaryProps } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, type ReactNode } from 'react';
import { Text, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider, useAuth } from '../src/auth';
import { setAccessTokenGetter } from '../src/lib/backend';
import { persistOptions, queryClient } from '../src/query';
import { Sentry } from '../src/sentry';
import { SendProvider } from '../src/send';
import { SettingsProvider, useSettings } from '../src/settings';
import { Button } from '../src/components/ui';
import { colors, space, type } from '../src/theme';

const theme = {
  ...DarkTheme,
  colors: { ...DarkTheme.colors, background: colors.bg, card: colors.bg, primary: colors.accent, text: colors.text, border: colors.border },
};

/** Geeft niet-React code (backend.ts) toegang tot het Privy access token. */
function BackendBridge({ children }: { children: ReactNode }) {
  const { getAccessToken } = useAuth();
  // Bewust tijdens render (niet in useEffect): effects van kinderen (profiel, push) draaien vóór die van de
  // ouder, waardoor hun eerste verzoeken anders zonder token vertrokken en faalden met "Niet ingelogd".
  setAccessTokenGetter(getAccessToken);
  return <>{children}</>;
}

function AppStack() {
  const { loaded } = useSettings();
  if (!loaded) return <View style={{ flex: 1, backgroundColor: colors.bg }} />;
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="login" />
      <Stack.Screen name="terms" options={{ gestureEnabled: false, animation: 'fade' }} />
      <Stack.Screen name="(main)" options={{ animation: 'fade' }} />
      <Stack.Screen
        name="token/[mint]"
        options={{
          presentation: 'formSheet',
          sheetAllowedDetents: [0.92],
          sheetGrabberVisible: true,
          sheetCornerRadius: 26,
          contentStyle: { backgroundColor: colors.card },
        }}
      />
      <Stack.Screen name="swap" options={{ presentation: 'modal' }} />
      <Stack.Screen name="search" options={{ presentation: 'modal' }} />
      <Stack.Screen name="success" options={{ gestureEnabled: false }} />
    </Stack>
  );
}

function RootLayout() {
  const [fontsLoaded] = useFonts({ Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold, Inter_800ExtraBold });

  if (!fontsLoaded) return <View style={{ flex: 1, backgroundColor: colors.bg }} />;

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: colors.bg }}>
      <SafeAreaProvider>
        <ThemeProvider value={theme}>
          <PersistQueryClientProvider client={queryClient} persistOptions={persistOptions}>
            <SettingsProvider>
              <AuthProvider>
                <BackendBridge>
                  <SendProvider>
                    <StatusBar style="light" />
                    <AppStack />
                  </SendProvider>
                </BackendBridge>
              </AuthProvider>
            </SettingsProvider>
          </PersistQueryClientProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

/**
 * Vangnet als een scherm crasht: rustige melding met "Opnieuw proberen" in plaats van een wit scherm.
 * Expo Router gebruikt deze export automatisch voor alle onderliggende routes.
 */
export function ErrorBoundary({ retry }: ErrorBoundaryProps) {
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg, justifyContent: 'center', padding: space.xl, gap: space.lg }}>
      <Text style={type.h1} accessibilityRole="header">
        Er ging iets mis
      </Text>
      <Text style={[type.body, { color: colors.textSecondary, lineHeight: 23 }]}>
        Dit scherm kon niet worden geladen. Je sleutels en saldo staan veilig op de blockchain. Controleer bij twijfel je activiteit voordat je iets opnieuw verstuurt.
      </Text>
      <Button label="Opnieuw proberen" onPress={retry} />
    </View>
  );
}

// Sentry.wrap vangt ook crashes in de render-boom op (no-op als Sentry uit staat).
export default Sentry.wrap(RootLayout);
