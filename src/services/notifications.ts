import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { phaseLabels, type Phase } from '@/domain/timerEngine';

const CHANNEL = 'timer-phases';
let configured = false;

async function configure(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  if (!configured) {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({ shouldShowBanner: false, shouldShowList: false, shouldPlaySound: false, shouldSetBadge: false }),
    });
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync(CHANNEL, {
        name: 'Cambios de fase',
        // eslint-disable-next-line import/namespace -- exportado vía `export *` desde los tipos
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 300, 150, 300],
        sound: 'default',
      });
    }
    configured = true;
  }
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  const asked = await Notifications.requestPermissionsAsync();
  return asked.granted;
}

/**
 * Cuando la app pasa a segundo plano con el reloj corriendo, programa un aviso
 * por cada cambio de fase restante (máximo 60, límite de iOS).
 */
export async function schedulePhaseAlerts(phases: Phase[], transitions: { at: number; nextIndex: number }[]) {
  try {
    if (!(await configure())) return;
    await Notifications.cancelAllScheduledNotificationsAsync();
    for (const t of transitions.slice(0, 60)) {
      const next = phases[t.nextIndex];
      const title = next ? phaseLabels[next.kind] : '¡Rutina terminada!';
      const body = next ? `Ronda ${next.round} · Serie ${next.set}` : 'Buen trabajo.';
      await Notifications.scheduleNotificationAsync({
        content: { title, body, sound: 'default' },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(t.at), channelId: CHANNEL },
      });
    }
  } catch {
    /* sin permiso o no soportado: el reloj sigue siendo exacto al volver */
  }
}

export async function cancelPhaseAlerts() {
  if (Platform.OS === 'web') return;
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
  } catch {
    /* nada que cancelar */
  }
}
