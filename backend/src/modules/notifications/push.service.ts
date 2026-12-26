import { sendNotification, WebPushError } from "web-push";
import { z } from "zod";
import { FRONTEND_ORIGIN } from "../../lib/frontendOrigin.js";
import { prisma } from "../../lib/prisma.js";
import { captureFailure } from "../observability/signalements.service.js";

/** Those of Chrome, Firefox, Safari and Edge: the server never calls another address (FR-005). */
const PUSH_SERVICES =
  /(^|\.)(fcm\.googleapis\.com|push\.services\.mozilla\.com|push\.apple\.com|notify\.windows\.com)$/;

/** What a browser gives of its subscription. */
export const pushSubscriptionSchema = z.object({
  endpoint: z.url({ protocol: /^https$/, hostname: PUSH_SERVICES }).max(2000),
  keys: z.object({ p256dh: z.base64url().length(87), auth: z.base64url().length(22) })
});

/** Null without keys in the environment: notifications are then not offered. */
function vapidDetails() {
  const { VAPID_PUBLIC_KEY: publicKey, VAPID_PRIVATE_KEY: privateKey } = process.env;
  if (!publicKey || !privateKey) return null;
  // Whom a push service can write to about this server: it accepts no plain http address.
  const subject = FRONTEND_ORIGIN.startsWith("https:")
    ? FRONTEND_ORIGIN
    : "mailto:admin@example.com";
  return { subject, publicKey, privateKey };
}

/** What a browser needs to subscribe, and the member's devices that already did. */
export async function pushStatus(userId: string) {
  const devices = await prisma.pushSubscription.findMany({ where: { userId } });
  return {
    publicKey: vapidDetails()?.publicKey ?? null,
    endpoints: devices.map(({ endpoint }) => endpoint)
  };
}

/** A device has one owner at a time: the last member who turned notifications on. */
export async function addDevice(
  userId: string,
  { endpoint, keys }: z.infer<typeof pushSubscriptionSchema>
) {
  const { p256dh, auth } = keys;
  await prisma.pushSubscription.upsert({
    where: { endpoint },
    create: { endpoint, userId, p256dh, auth },
    update: { userId, p256dh, auth }
  });
}

/** Never throws because of a device: an email must not be sent again for it (FR-004). */
export async function push(
  devices: { userId: string; endpoint?: string },
  notification: { title: string; path: string }
) {
  const details = vapidDetails();
  if (!details) return;
  const subscriptions = await prisma.pushSubscription.findMany({ where: devices });
  await Promise.all(
    subscriptions.map(async ({ endpoint, p256dh, auth }) => {
      try {
        await sendNotification(
          { endpoint, keys: { p256dh, auth } },
          JSON.stringify(notification),
          // Beyond a day, the email has long been read.
          { vapidDetails: details, TTL: 24 * 60 * 60, timeout: 10_000 }
        );
      } catch (err) {
        // The browser ended this subscription: turned off, signed out or uninstalled.
        if (err instanceof WebPushError && [404, 410].includes(err.statusCode)) {
          await prisma.pushSubscription.deleteMany({ where: { endpoint } });
        } else {
          await captureFailure("notifications.push", err);
        }
      }
    })
  );
}
