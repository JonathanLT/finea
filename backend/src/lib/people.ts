interface Person {
  email: string;
  firstName: string | null;
  lastName: string | null;
}

/** Names are optional: accounts created by invitation only have an email. */
export function displayName({ firstName, lastName, email }: Person): string {
  return [firstName, lastName].filter(Boolean).join(" ") || email;
}
