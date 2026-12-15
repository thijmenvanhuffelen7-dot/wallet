// Scherm 7 – Gelukt (voor versturen, swappen en staken).
import * as Haptics from 'expo-haptics';
import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Icon } from '../src/components/Icon';
import { Button, FadeIn, useReducedMotion } from '../src/components/ui';
import { explorerTx } from '../src/config';
import { useSendDraft } from '../src/send';
import { colors, space, type } from '../src/theme';

export default function Success() {
  const { result, setDraft, setResult } = useSendDraft();
  const reduced = useReducedMotion();
  const [scale] = useState(() => new Animated.Value(reduced ? 1 : 0.6));

  const title = result?.title ?? 'Gelukt';
  useEffect(() => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    AccessibilityInfo.announceForAccessibility(`${title}. ${result?.subtitle ?? ''}`);
    // Alleen bij binnenkomst: niet opnieuw aankondigen als het resultaat bij het sluiten wordt gewist.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (reduced) {
      scale.setValue(1);
      return;
    }
    Animated.spring(scale, { toValue: 1, friction: 5, tension: 140, useNativeDriver: true }).start();
  }, [reduced, scale]);

  function done() {
    setDraft(null);
    setResult(null);
    router.dismissTo('/home');
  }

  const real = !!result?.signature && result.signature !== 'DEMO';

  return (
    <SafeAreaView style={styles.root}>
      <View style={styles.center}>
        <Animated.View style={[styles.check, { transform: [{ scale }] }]} accessible={false}>
          <Icon name="check" size={48} color={colors.onAccent} strokeWidth={3} />
        </Animated.View>
        <FadeIn delay={120} style={{ alignItems: 'center', gap: space.sm }}>
          <Text style={[type.h1, { textAlign: 'center' }]} accessibilityRole="header">
            {title}
          </Text>
          {result && <Text style={[type.body, { color: colors.textSecondary, textAlign: 'center' }]}>{result.subtitle}</Text>}
          {result?.signature === 'DEMO' && (
            <Text style={[type.small, { textAlign: 'center', marginTop: space.sm }]}>Demo-modus: er is niets echt verstuurd.</Text>
          )}
        </FadeIn>
      </View>
      <FadeIn delay={220} style={{ gap: space.md }}>
        {real && (
          <Button
            label="Bekijk op Solscan"
            variant="secondary"
            icon="external"
            hint="Opent de transactie in je browser"
            onPress={() => Linking.openURL(explorerTx(result!.signature))}
          />
        )}
        <Button label="Klaar" onPress={done} hint="Terug naar Home" />
      </FadeIn>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg, padding: space.xl },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.xl },
  check: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
