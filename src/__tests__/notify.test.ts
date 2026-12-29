import * as Notifications from 'expo-notifications';

import { onNotificationTap, syncRestAlert, syncTopic } from '@/lib/notify';

const mockPlanned = new Map<string, unknown>();
let mockGranted = true;
jest.mock('expo-notifications', () => ({
  setNotificationHandler: jest.fn(),
  AndroidImportance: { HIGH: 4, DEFAULT: 3, LOW: 2 },
  setNotificationChannelAsync: jest.fn(async () => null),
  deleteNotificationChannelAsync: async () => {},
  SchedulableTriggerInputTypes: { DATE: 'date' },
  getPermissionsAsync: async () => ({ granted: mockGranted }),
  getAllScheduledNotificationsAsync: async () => [...mockPlanned.keys()].map((identifier) => ({ identifier })),
  cancelScheduledNotificationAsync: async (id: string) => void mockPlanned.delete(id),
  scheduleNotificationAsync: async (n: { identifier: string }) => void mockPlanned.set(n.identifier, n),
  addNotificationResponseReceivedListener: jest.fn(() => ({ remove: jest.fn() })),
  getLastNotificationResponse: jest.fn(() => null),
  clearLastNotificationResponse: jest.fn(),
}));

jest.mock('expo-linking', () => ({ createURL: (path: string) => `amigains://${path}` }));
const mockSet = jest.fn();
jest.mock('@/modules/rest-timer', () => ({ __esModule: true, default: { set: (r: unknown) => mockSet(r) } }));

const settle = () => new Promise((r) => setTimeout(r, 20));
const n = (id: string, inMs = 60000) => ({ id, at: Date.now() + inMs, title: 't', body: 'b', url: '/morning' });

test('un sujet remplace ses notifications sans toucher aux autres', async () => {
  syncTopic('complement', [n('complement:a')]);
  syncTopic('matin', [n('matin:1'), n('matin:2')]);
  syncTopic('matin', [n('matin:3'), n('matin:hier', -1000)]);
  await settle();
  expect([...mockPlanned.keys()]).toEqual(['complement:a', 'matin:3']);
  expect(mockPlanned.get('matin:3')).toMatchObject({ content: { data: { url: '/morning' } }, trigger: { channelId: 'matin' } });
  mockGranted = false;
  syncTopic('matin', [n('matin:4')]);
  await settle();
  expect([...mockPlanned.keys()]).toEqual(['complement:a']);
});

test('un toucher n’ouvre l’écran qu’une fois, même au lancement', () => {
  const tap = { notification: { date: 1, request: { identifier: 'matin:1', content: { data: { url: '/morning' } } } } };
  jest.mocked(Notifications.getLastNotificationResponse).mockReturnValueOnce(tap as never);
  const open = jest.fn();
  onNotificationTap(open);
  jest.mocked(Notifications.addNotificationResponseReceivedListener).mock.calls[0][0](tap as never);
  expect(open.mock.calls).toEqual([['/morning']]);
});

test('sur Android, le module du projet prend le repos en charge, sans seconde notification', async () => {
  mockGranted = true;
  const endsAt = Date.now() + 60000;
  syncRestAlert(endsAt, '/live/1');
  await settle();
  expect(mockSet).toHaveBeenLastCalledWith(expect.objectContaining({ endsAt, url: expect.stringContaining('live/1'), endTitle: 'Repos terminé' }));
  const { channelId, endChannelId } = mockSet.mock.lastCall![0];
  const created = jest.mocked(Notifications.setNotificationChannelAsync).mock.calls.map(([id]) => id);
  expect(created).toEqual(expect.arrayContaining([channelId, endChannelId]));
  expect(mockPlanned.has('repos')).toBe(false);
});

test('un repos passé pendant sa préparation ne sonne pas', async () => {
  syncRestAlert(Date.now() + 60000);
  syncRestAlert(null);
  await settle();
  expect(mockSet).toHaveBeenLastCalledWith(null);
});
