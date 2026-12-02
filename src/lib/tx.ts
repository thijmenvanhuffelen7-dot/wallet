// Ondertekenen + versturen met één hook. Checkt biometrie als die aan staat.
import type { VersionedTransaction } from '@solana/web3.js';
import * as Haptics from 'expo-haptics';
import * as LocalAuthentication from 'expo-local-authentication';
import { useCallback } from 'react';
import { Platform } from 'react-native';
import { useAuth } from '../auth';
import { isDemo } from '../config';
import { useSettings } from '../settings';
import { friendlyError, sendSigned } from './solana';

async function checkBiometrics(): Promise<void> {
  if (Platform.OS === 'web') return;
  const has = await LocalAuthentication.hasHardwareAsync();
  const enrolled = has && (await LocalAuthentication.isEnrolledAsync());
  if (!enrolled) return;
  const res = await LocalAuthentication.authenticateAsync({ promptMessage: 'Bevestig de transactie', cancelLabel: 'Annuleren' });
  if (!res.success) throw new Error('Bevestiging geannuleerd.');
}

export function useSendTransaction() {
  const { signTransaction } = useAuth();
  const { settings } = useSettings();

  return useCallback(
    async (tx: VersionedTransaction): Promise<string> => {
      if (isDemo) {
        await new Promise((r) => setTimeout(r, 1000));
        return 'DEMO';
      }
      if (settings.biometrics) await checkBiometrics();
      let signed: VersionedTransaction;
      try {
        signed = await signTransaction(tx);
      } catch (e) {
        throw friendlyError(e);
      }
      const signature = await sendSigned(signed);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      return signature;
    },
    [signTransaction, settings.biometrics],
  );
}

export { checkBiometrics };

/** Blockhashes zijn ±60 s geldig; is een gebouwde transactie ouder dan dit, dan bouwen we hem opnieuw. */
export const TX_MAX_AGE_MS = 40_000;
