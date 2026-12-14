import { Platform } from 'react-native';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';
import { supabase, isSupabaseConfigured } from './supabase';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export async function registerPushToken(userId: string): Promise<string | null> {
  if (!Device.isDevice) throw new Error('Las notificaciones push requieren un dispositivo físico.');
  const permission = await Notifications.getPermissionsAsync();
  let status = permission.status;
  if (status !== 'granted') status = (await Notifications.requestPermissionsAsync()).status;
  if (status !== 'granted') return null;

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'Ritmo 30', importance: Notifications.AndroidImportance.DEFAULT,
      vibrationPattern: [0, 180, 100, 180], lightColor: '#A8B69E',
    });
  }

  const projectId = Constants.easConfig?.projectId;
  if (!projectId) throw new Error('Falta configurar EAS projectId para obtener el token push.');
  const token = (await Notifications.getExpoPushTokenAsync({ projectId })).data;

  if (isSupabaseConfigured) {
    const { error } = await supabase.from('push_tokens').upsert({
      user_id: userId, expo_push_token: token, platform: Platform.OS,
      updated_at: new Date().toISOString(),
    }, { onConflict: 'expo_push_token' });
    if (error) throw error;
  }
  return token;
}

export async function scheduleDailyQuietHoursReminder(hour: number, minute: number) {
  await Notifications.cancelScheduledNotificationAsync('quiet-hours-reminder').catch(() => undefined);
  return Notifications.scheduleNotificationAsync({
    identifier: 'quiet-hours-reminder',
    content: { title: 'Hora de desconectar', body: 'Dejad las pantallas y preparaos para descansar.', sound: false },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour, minute },
  });
}
