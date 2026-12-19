import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import {
  getDailyReminderSettings,
  hasTransactionsOnDate,
} from '../database/queries';
import type { DailyReminderSettings } from '../types/finance';
import { toDateStr } from '../utils/date';

const REMINDER_CHANNEL_ID = 'nalra-daily-reminder';
const REMINDER_KIND = 'daily_reminder';
const SCHEDULE_DAYS_AHEAD = 14;

let isHandlerConfigured = false;
let syncQueue: Promise<void> = Promise.resolve();

export function formatReminderTime(hour: number, minute: number): string {
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

export function configureNotifications(): void {
  if (isHandlerConfigured || Platform.OS === 'web') {
    return;
  }
  try {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      }),
    });
    isHandlerConfigured = true;
  } catch (error) {
    console.warn('[Nalra Reminder] Handler tidak dapat disetel:', error);
  }
}

async function ensureAndroidChannel(): Promise<void> {
  if (Platform.OS !== 'android') {
    return;
  }
  try {
    await Notifications.setNotificationChannelAsync(REMINDER_CHANNEL_ID, {
      name: 'Pengingat Catat Harian',
      description:
        'Notifikasi pengingat harian jika kamu belum mencatat transaksi hari ini.',
      importance: Notifications.AndroidImportance.DEFAULT,
      sound: 'default',
      vibrationPattern: [0, 200, 150, 200],
      lightColor: '#D69148',
    });
  } catch (error) {
    console.warn('[Nalra Reminder] Gagal membuat channel Android:', error);
  }
}

function getNotificationErrorMessage(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error ?? '');
  if (/unavail|cannot find native|expo go|not supported/i.test(raw)) {
    return 'Modul notifikasi belum tersedia di aplikasi ini (pastikan sudah build/install APK v1.6.0 terbaru, bukan Expo Go atau APK lama).';
  }
  return raw || 'Pastikan izin notifikasi tidak diblokir oleh sistem perangkat.';
}

export async function requestReminderPermission(): Promise<boolean> {
  if (Platform.OS === 'web') {
    return false;
  }
  configureNotifications();
  await ensureAndroidChannel();

  try {
    const existing = await Notifications.getPermissionsAsync();
    if (existing.granted) {
      return true;
    }
    const requested = await Notifications.requestPermissionsAsync();
    return requested.granted;
  } catch (error) {
    throw new Error(getNotificationErrorMessage(error));
  }
}

async function cancelExistingReminders(): Promise<void> {
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  const mine = scheduled.filter(
    (item) => item.content.data?.kind === REMINDER_KIND
  );
  await Promise.all(
    mine.map((item) =>
      Notifications.cancelScheduledNotificationAsync(item.identifier).catch(
        () => undefined
      )
    )
  );
}

async function runSyncDailyReminder(
  overrideSettings?: DailyReminderSettings
): Promise<boolean> {
  if (Platform.OS === 'web') {
    return false;
  }

  configureNotifications();

  try {
    const settings = overrideSettings ?? (await getDailyReminderSettings());
    await cancelExistingReminders();

    if (!settings.enabled) {
      return false;
    }

    const permission = await Notifications.getPermissionsAsync();
    if (!permission.granted) {
      return false;
    }

    await ensureAndroidChannel();

    const now = new Date();
    const todayStr = toDateStr(now);
    const hasLoggedToday = await hasTransactionsOnDate(todayStr);

    for (let dayOffset = 0; dayOffset < SCHEDULE_DAYS_AHEAD; dayOffset++) {
      const target = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() + dayOffset,
        settings.hour,
        settings.minute,
        0,
        0
      );

      // Hari ini dilewati jika waktunya sudah lewat atau pengguna sudah mencatat transaksi hari ini
      if (dayOffset === 0 && (target.getTime() <= now.getTime() + 5_000 || hasLoggedToday)) {
        continue;
      }

      if (target.getTime() <= now.getTime() + 5_000) {
        continue;
      }

      await Notifications.scheduleNotificationAsync({
        content: {
          title: 'Sudah catat keuanganmu hari ini?',
          body: 'Yuk luangkan sebentar untuk mencatat pengeluaran atau pemasukan hari ini di Nalra.',
          sound: 'default',
          color: '#2B463C',
          data: { kind: REMINDER_KIND },
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: target,
          channelId: REMINDER_CHANNEL_ID,
        },
      });
    }

    return true;
  } catch (error) {
    console.warn('[Nalra Reminder] Gagal menyinkronkan pengingat:', error);
    return false;
  }
}

/**
 * Menyinkronkan jadwal pengingat harian secara berurutan (anti race condition).
 * Tidak pernah melempar error ke UI agar operasi transaksi tetap lancar saat offline/di Expo Go.
 */
export function syncDailyReminder(
  overrideSettings?: DailyReminderSettings
): Promise<void> {
  const next = syncQueue
    .then(() => runSyncDailyReminder(overrideSettings))
    .then(() => undefined);
  syncQueue = next.catch(() => undefined);
  return next;
}

export async function sendTestReminderNotification(): Promise<boolean> {
  if (Platform.OS === 'web') {
    return false;
  }
  const granted = await requestReminderPermission();
  if (!granted) {
    return false;
  }

  const content: Notifications.NotificationContentInput = {
    title: 'Sudah catat keuanganmu hari ini?',
    body: 'Ini contoh pengingat harian Nalra. Pengingat otomatis dilewati jika kamu sudah mencatat transaksi hari itu.',
    sound: 'default',
    color: '#2B463C',
    data: { kind: `${REMINDER_KIND}_test` },
  };

  try {
    await Notifications.scheduleNotificationAsync({
      content,
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: new Date(Date.now() + 2500),
        channelId: REMINDER_CHANNEL_ID,
      },
    });
    return true;
  } catch (scheduleErr) {
    console.warn(
      '[Nalra Reminder] DATE test trigger gagal, mencoba kirim langsung:',
      scheduleErr
    );
    try {
      await Notifications.scheduleNotificationAsync({
        content,
        trigger: null,
      });
      return true;
    } catch (immediateErr) {
      throw new Error(getNotificationErrorMessage(immediateErr));
    }
  }
}
