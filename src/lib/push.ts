// Pushmeldingen bij ontvangen geld: Expo push token → Supabase → Helius-webhook stuurt melding.
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { hasBackend } from '../config';
import { callFn } from './backend';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export async function registerForPush(address: string): Promise<'ok' | 'denied' | 'unavailable'> {
  if (!hasBackend || Platform.OS === 'web' || !Device.isDevice) return 'unavailable';
  const projectId =
    (Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined)?.eas?.projectId ??
    Constants.easConfig?.projectId;
  if (!projectId) return 'unavailable'; // pas na `eas init` beschikbaar

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'Transacties',
      importance: Notifications.AndroidImportance.HIGH,
    });
  }
  const current = await Notifications.getPermissionsAsync();
  let granted = current.granted;
  if (!granted && current.canAskAgain) granted = (await Notifications.requestPermissionsAsync()).granted;
  if (!granted) return 'denied';

  const token = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
  await callFn('profile', { action: 'registerPush', token, address }, { auth: true });
  return 'ok';
}
