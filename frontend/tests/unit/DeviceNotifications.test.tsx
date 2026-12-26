import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import DeviceNotifications from "../../src/components/DeviceNotifications.js";
import { apiClient } from "../../src/services/apiClient.js";
import { pushApi } from "../../src/services/pushApi.js";

/** A browser whose subscription and permission are ours to set. */
function browser(permission: NotificationPermission) {
  let current: object | null = null;
  const create = (endpoint: string) => ({
    endpoint,
    toJSON: () => ({ endpoint, keys: {} }),
    unsubscribe: vi.fn(async () => {
      current = null;
      return true;
    })
  });
  const subscribe = vi.fn(async () => (current = create("https://push.test/new")));
  vi.stubGlobal("Notification", { permission });
  vi.stubGlobal("navigator", {
    serviceWorker: {
      getRegistration: async () => ({
        pushManager: { getSubscription: async () => current, subscribe }
      })
    }
  });
  return { subscribe, leave: (endpoint: string) => (current = create(endpoint)) };
}

describe("DeviceNotifications (038)", () => {
  const endpoints: string[] = [];
  beforeEach(() => {
    endpoints.length = 0;
    vi.spyOn(apiClient, "get").mockImplementation(async () => ({ publicKey: "key", endpoints }));
    vi.spyOn(apiClient, "put").mockImplementation(async (_path, body) => {
      endpoints.push((body as { endpoint: string }).endpoint);
    });
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });
  const box = () => screen.findByRole("checkbox", { name: /Aussi sur cet appareil/ });

  it("turns this device on, then off", async () => {
    const { subscribe } = browser("granted");
    render(<DeviceNotifications />);
    expect(await box()).not.toBeChecked();
    fireEvent.click(await box());
    await waitFor(async () => expect(await box()).toBeChecked());
    expect(subscribe).toHaveBeenCalledWith({ userVisibleOnly: true, applicationServerKey: "key" });
    expect(apiClient.put).toHaveBeenCalledWith(
      "/notifications/push",
      expect.objectContaining({ endpoint: "https://push.test/new" })
    );
    await waitFor(async () => expect(await box()).toBeEnabled());
    fireEvent.click(await box());
    await waitFor(async () => expect(await box()).not.toBeChecked());
    expect(await pushApi.endpoint()).toBeUndefined();
  });

  it("does not show another member's device as one's own, and replaces it", async () => {
    const former = browser("granted").leave("https://push.test/theirs") as unknown as {
      unsubscribe: () => void;
    };
    render(<DeviceNotifications />);
    expect(await box()).not.toBeChecked();
    fireEvent.click(await box());
    await waitFor(async () => expect(await box()).toBeChecked());
    expect(former.unsubscribe).toHaveBeenCalled();
  });

  it("explains a refusal, a block, and a browser that receives nothing", async () => {
    const { subscribe } = browser("default");
    subscribe.mockRejectedValue(new DOMException("Refused", "NotAllowedError"));
    const { unmount } = render(<DeviceNotifications />);
    fireEvent.click(await box());
    expect(await screen.findByRole("alert")).toHaveTextContent(/n'a pas pu activer/);
    expect(await box()).not.toBeChecked();
    unmount();

    browser("denied");
    const blocked = render(<DeviceNotifications />);
    expect(await screen.findByText(/sont bloquées/)).toBeInTheDocument();
    expect(await box()).toBeDisabled();
    blocked.unmount();

    vi.stubGlobal("navigator", {});
    render(<DeviceNotifications />);
    expect(await screen.findByText(/Sur iPhone et iPad/)).toBeInTheDocument();
    expect(await box()).toBeDisabled();
  });

  it("offers nothing when the server has no keys", async () => {
    browser("granted");
    const get = vi.mocked(apiClient.get).mockResolvedValue({ publicKey: null, endpoints });
    const { container } = render(<DeviceNotifications />);
    await waitFor(() => expect(get).toHaveBeenCalled());
    expect(container).toBeEmptyDOMElement();
  });
});
