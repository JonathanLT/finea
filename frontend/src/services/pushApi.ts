import { apiClient } from "./apiClient.js";

export interface PushStatus {
  /** Null when the server has no keys: there is nothing to offer. */
  publicKey: string | null;
  /** False in development and on an iPhone where Finéa is not installed. */
  supported: boolean;
  /** Whether this device receives the notifications of the member signed in. */
  on: boolean;
}

const pushManager = async () =>
  (await navigator.serviceWorker?.getRegistration())?.pushManager as PushManager | undefined;
const subscription = async () => (await pushManager())?.getSubscription();

export const pushApi = {
  status: async (): Promise<PushStatus> => {
    const { publicKey, endpoints } = await apiClient.get<{
      publicKey: string | null;
      endpoints: string[];
    }>("/notifications/push");
    const current = await subscription();
    return {
      publicKey,
      supported: Boolean(await pushManager()),
      on: Boolean(current && endpoints.includes(current.endpoint))
    };
  },
  /** The browser asks for its permission the first time. */
  turnOn: async (publicKey: string) => {
    // One left by another member, or by former keys, would be refused.
    await pushApi.turnOff();
    const created = await (await pushManager())!.subscribe({
      userVisibleOnly: true,
      applicationServerKey: publicKey
    });
    await apiClient.put<void>("/notifications/push", created.toJSON());
  },
  /** Enough for nothing more to arrive: the server forgets the device at its next notification. */
  turnOff: async () => void (await (await subscription())?.unsubscribe()),
  endpoint: async () => (await subscription())?.endpoint
};
