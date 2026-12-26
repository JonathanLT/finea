import { t } from "./i18n.js";

interface Person {
  email: string;
  firstName: string | null;
  lastName: string | null;
}

/** Names are optional: accounts created by invitation only have an email. */
export function displayName({ firstName, lastName, email }: Person): string {
  return [firstName, lastName].filter(Boolean).join(" ") || email;
}

export function initials({ firstName, lastName, email }: Person): string {
  return ((firstName?.[0] ?? "") + (lastName?.[0] ?? "") || email[0]).toUpperCase();
}

export function memberCount(count: number): string {
  return t("{count} membre|{count} membres", { count });
}
