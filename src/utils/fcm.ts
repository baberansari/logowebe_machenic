import { prisma } from '../config/database';

/**
 * Sends push via Expo Push API (works with Expo Go + FCM under the hood on Android).
 * Device tokens are stored on users.fcmToken at login.
 */
export async function sendPushToUser(
  userId: string,
  notification: { title: string; body: string; data?: Record<string, string> },
) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { fcmToken: true },
  });
  if (!user?.fcmToken) return { sent: false, reason: 'no_token' as const };

  try {
    const res = await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Accept-Encoding': 'gzip, deflate',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        to: user.fcmToken,
        sound: 'default',
        title: notification.title,
        body: notification.body,
        data: notification.data || {},
        channelId: 'findmachenic',
      }),
    });
    const json = await res.json();
    return { sent: true, response: json };
  } catch (err) {
    console.error('[FCM/Expo Push]', err);
    return { sent: false, reason: 'send_failed' as const };
  }
}

export async function notifyUser(
  userId: string,
  input: {
    type: string;
    title: string;
    body: string;
    data?: Record<string, unknown>;
  },
) {
  await prisma.notification.create({
    data: {
      userId,
      type: input.type as never,
      title: input.title,
      body: input.body,
      data: input.data ? JSON.stringify(input.data) : null,
    },
  });

  const data: Record<string, string> = {};
  if (input.data) {
    for (const [k, v] of Object.entries(input.data)) {
      data[k] = typeof v === 'string' ? v : JSON.stringify(v);
    }
  }

  await sendPushToUser(userId, {
    title: input.title,
    body: input.body,
    data,
  });
}
