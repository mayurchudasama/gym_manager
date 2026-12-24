import notifee, {AlarmType, AndroidImportance, AuthorizationStatus, TriggerType} from 'react-native-notify-kit';

import {DEFAULT_REMINDER_TIME, isTimeOfDay, planDailySummaries, type DailySummary, type TimeOfDay} from '@gym/domain/reminders';
import {i18n} from '../../localization/i18n';
import {logger} from '../../shared/logging/logger';
import {useMembersStore} from '../../store/members.store';
import {getDeviceSetting, setDeviceSetting} from '../storage/deviceSettings';

const CHANNEL_ID = 'daily-summary';

export async function getReminderTime(): Promise<TimeOfDay> {
  const saved = await getDeviceSetting('notification_time');
  return saved && isTimeOfDay(saved) ? saved : DEFAULT_REMINDER_TIME;
}

export async function notificationsAllowed(): Promise<boolean> {
  const {authorizationStatus} = await notifee.getNotificationSettings();
  return authorizationStatus >= AuthorizationStatus.AUTHORIZED;
}

export async function permissionAsked(): Promise<boolean> {
  return (await getDeviceSetting('notifications_asked')) !== null;
}

/** Shows the system permission prompt and remembers that it was shown. */
export async function askPermission(): Promise<boolean> {
  await setDeviceSetting('notifications_asked', '1');
  const {authorizationStatus} = await notifee.requestPermission();
  return authorizationStatus >= AuthorizationStatus.AUTHORIZED;
}

/** "3 packages end today · 5 more in the next 3 days" */
export function summaryText({endingToday, endingSoon}: Pick<DailySummary, 'endingToday' | 'endingSoon'>): string {
  if (endingToday === 0) return i18n.t('dashboard.alert.soon', {count: endingSoon});
  const parts = [i18n.t('dashboard.alert.today', {count: endingToday})];
  if (endingSoon > 0) parts.push(i18n.t('dashboard.alert.moreSoon', {count: endingSoon}));
  return parts.join(' · ');
}

/** What is scheduled now; lets us skip the work when a reload changes nothing. */
let scheduled: string | null = null;

async function reschedule(): Promise<void> {
  const {status, items} = useMembersStore.getState();
  // Never act on a list that has not loaded: it would wipe the real reminders.
  if (status !== 'ready') return;

  let allowed = await notificationsAllowed();
  // Ask once, when there is a first member to be reminded about, not on a blank first launch.
  if (!allowed && items.length > 0 && !(await permissionAsked())) allowed = await askPermission();
  if (!allowed) {
    scheduled = null;
    return;
  }

  const plan = planDailySummaries(items, new Date(), await getReminderTime());
  const signature = JSON.stringify([i18n.language, plan]);
  if (signature === scheduled) return;

  scheduled = null;
  await notifee.cancelTriggerNotifications();
  await notifee.createChannel({
    id: CHANNEL_ID,
    name: i18n.t('notifications.channel'),
    importance: AndroidImportance.DEFAULT,
  });
  for (const summary of plan) {
    if (summary.fireAt <= Date.now()) continue;
    await notifee.createTriggerNotification(
      {
        id: `${CHANNEL_ID}-${summary.date}`,
        title: i18n.t('notifications.title'),
        body: summaryText(summary),
        android: {channelId: CHANNEL_ID, smallIcon: 'ic_notification', pressAction: {id: 'default'}},
        ios: {sound: 'default'},
      },
      {
        type: TriggerType.TIMESTAMP,
        timestamp: summary.fireAt,
        // Inexact: a few minutes late is fine, and it needs no "exact alarm" permission.
        alarmManager: {type: AlarmType.SET_AND_ALLOW_WHILE_IDLE},
      },
    );
  }
  scheduled = signature;
}

let running: Promise<void> | null = null;
let again = false;

/**
 * Cancels and re-schedules the daily summaries from the current members list.
 * Calls made while one is running are merged into a single extra run. Never throws:
 * a notification problem must not get in the way of saving a member.
 */
export function syncDailySummaries(): Promise<void> {
  if (running) {
    again = true;
    return running;
  }
  running = (async () => {
    do {
      again = false;
      try {
        await reschedule();
      } catch (error) {
        logger.warn('Could not schedule daily summaries', error);
      }
    } while (again);
  })().finally(() => {
    running = null;
  });
  return running;
}

/** Makes the next sync cancel and re-create everything (app opened, permission may have changed). */
export function forgetScheduled(): void {
  scheduled = null;
}

export async function saveReminderTime(time: TimeOfDay): Promise<void> {
  if (!isTimeOfDay(time)) throw new RangeError(`Invalid time ${time}`);
  await setDeviceSetting('notification_time', time);
  await syncDailySummaries();
}
