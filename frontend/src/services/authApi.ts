import type { Language } from "../lib/i18n.js";
import { apiClient } from "./apiClient.js";

export interface AuthUser {
  id: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  pictureUrl: string | null;
  /** Null until the app saves the one in use, so that emails are written in it. */
  language: Language | null;
  notifyUpcoming: boolean;
  notifyAlerts: boolean;
  notifyMonthly: boolean;
}

export const authApi = {
  me: () => apiClient.get<AuthUser>("/auth/me"),
  updateMe: (changes: Partial<Omit<AuthUser, "id" | "email" | "pictureUrl">>) =>
    apiClient.patch<AuthUser>("/auth/me", changes),
  deleteMe: () => apiClient.delete("/auth/me"),
  sendTestEmail: () => apiClient.post<void>("/notifications/test"),
  logout: () => apiClient.post<void>("/auth/logout"),
  /** `endpoint`: where this device receives its notifications, which go on (038). */
  logoutOtherDevices: (endpoint?: string) =>
    apiClient.post<void>("/auth/logout-others", { endpoint })
};
