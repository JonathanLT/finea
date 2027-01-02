import { apiClient } from "./apiClient.js";
import type { Account } from "./accountsApi.js";
import type { Category } from "./categoriesApi.js";

export interface Foyer {
  id: string;
  name: string;
  /** ISO 4217 code: every amount of the foyer is in this currency. */
  currency: string;
  /** What the account held before the first movement recorded; may be negative. */
  openingBalanceCents: number;
  /** The balance below which the members are told. Absent from an older offline copy. */
  alertThresholdCents?: number;
  myRole: "admin" | "member";
  /** Absent from a copy kept offline by an older version. */
  categories?: Category[];
  /** Those besides the main one. */
  accounts?: Account[];
}

export interface Member {
  userId: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  pictureUrl: string | null;
  role: "admin" | "member";
  joinedAt: string;
  isMe: boolean;
}

/** Sent, but not accepted yet. */
export interface PendingInvitation {
  id: string;
  email: string;
  expiresAt: string;
}

export interface InvitationPreview {
  foyerName: string;
  invitedEmail: string;
  status: "pending" | "accepted" | "expired" | "cancelled";
}

export const foyersApi = {
  create: (name: string, currency: string) => apiClient.post<Foyer>("/foyers", { name, currency }),
  list: () => apiClient.get<Foyer[]>("/foyers"),
  update: (foyerId: string, changes: Partial<Pick<Foyer, "name" | "currency">>) =>
    apiClient.patch<Foyer>(`/foyers/${foyerId}`, changes),
  /** For any member. */
  setAlertThreshold: (foyerId: string, amountCents: number) =>
    apiClient.put<void>(`/foyers/${foyerId}/alert-threshold`, { amountCents }),
  delete: (foyerId: string) => apiClient.delete<void>(`/foyers/${foyerId}`),
  /** Erases all that is about money, for every member. Admins only. */
  reset: (foyerId: string) => apiClient.post<void>(`/foyers/${foyerId}/reset`),
  leave: (foyerId: string) => apiClient.delete<void>(`/foyers/${foyerId}/members/me`),

  listMembers: (foyerId: string) => apiClient.get<Member[]>(`/foyers/${foyerId}/members`),
  removeMember: (foyerId: string, userId: string) =>
    apiClient.delete<void>(`/foyers/${foyerId}/members/${userId}`),
  promoteToAdmin: (foyerId: string, userId: string) =>
    apiClient.patch<Member>(`/foyers/${foyerId}/members/${userId}/role`, { role: "admin" }),

  invite: (foyerId: string, email: string) =>
    apiClient.post<{ id: string; email: string; status: string }>(
      `/foyers/${foyerId}/invitations`,
      { email }
    ),
  /** Admins only, like every action on invitations. */
  listInvitations: (foyerId: string) =>
    apiClient.get<PendingInvitation[]>(`/foyers/${foyerId}/invitations`),
  cancelInvitation: (foyerId: string, invitationId: string) =>
    apiClient.delete<void>(`/foyers/${foyerId}/invitations/${invitationId}`)
};

export const invitationsApi = {
  preview: (token: string) => apiClient.get<InvitationPreview>(`/invitations/${token}`),
  accept: (token: string) => apiClient.post<Foyer>(`/invitations/${token}/accept`)
};
