/** SIGNUP_EMAILS: addresses separated by commas, or "*" for everyone (045 FR-002). */
const allowed = () =>
  (process.env.SIGNUP_EMAILS ?? "")
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);

/** Online and without the setting, only an invitation opens an account. */
export const isInvitationOnly = () =>
  process.env.NODE_ENV === "production" && allowed().length === 0;

export function maySignUp(email: string): boolean {
  const emails = allowed();
  if (emails.length === 0) return !isInvitationOnly();
  return emails.includes("*") || emails.includes(email.toLowerCase());
}
