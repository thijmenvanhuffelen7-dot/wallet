// Scherm 7 – Gelukt.
import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Icon } from '../src/components/Icon';
import { Button } from '../src/components/ui';
import { formatAmount, shortAddress } from '../src/format';
import { useSendDraft } from '../src/send';
import { colors, space, type } from '../src/theme';

export default function Success() {
  const { draft, setDraft } = useSendDraft();

  function done() {
    setDraft(null);
    router.dismissTo('/home');
  }

  return (
    <SafeAreaView style={styles.root}>
      <View style={styles.center}>
        <View style={styles.check}>
          <Icon name="check" size={48} color={colors.onAccent} strokeWidth={3} />
        </View>
        <Text style={type.h1}>Verstuurd</Text>
        {draft && (
          <Text style={[type.body, { color: colors.textSecondary, textAlign: 'center' }]}>
            {formatAmount(draft.amount, 6)} {draft.symbol} naar{' '}
            {draft.recipient.startsWith('@') ? draft.recipient : shortAddress(draft.recipient)}
          </Text>
        )}
      </View>
      <View style={{ gap: space.md }}>
        {draft?.signature && (
          <Button
            label="Bekijk op Solscan"
            variant="secondary"
            icon="external"
            onPress={() => Linking.openURL(`https://solscan.io/tx/${draft.signature}`)}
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
