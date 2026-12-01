// Scherm 7 – Gelukt (voor versturen, swappen en staken).
import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Icon } from '../src/components/Icon';
import { Button } from '../src/components/ui';
import { explorerTx } from '../src/config';
import { useSendDraft } from '../src/send';
import { colors, space, type } from '../src/theme';

export default function Success() {
  const { result, setDraft, setResult } = useSendDraft();

  function done() {
    setDraft(null);
    setResult(null);
    router.dismissTo('/home');
  }

  const real = !!result?.signature && result.signature !== 'DEMO';

  return (
    <SafeAreaView style={styles.root}>
      <View style={styles.center}>
        <View style={styles.check}>
          <Icon name="check" size={48} color={colors.onAccent} strokeWidth={3} />
        </View>
        <Text style={type.h1}>{result?.title ?? 'Gelukt'}</Text>
        {result && <Text style={[type.body, { color: colors.textSecondary, textAlign: 'center' }]}>{result.subtitle}</Text>}
        {result?.signature === 'DEMO' && <Text style={type.small}>Demo-modus: er is niets echt verstuurd.</Text>}
      </View>
      <View style={{ gap: space.md }}>
        {real && (
          <Button
            label="Bekijk op Solscan"
            variant="secondary"
            icon="external"
            onPress={() => Linking.openURL(explorerTx(result!.signature))}
          />
        )}
        <Button label="Klaar" onPress={done} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg, padding: space.xl },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.lg },
  check: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
